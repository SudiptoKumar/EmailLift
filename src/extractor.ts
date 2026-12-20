import { isFreeMailDomain, matchesProviders, type ProviderId } from './providers.ts';
import { rescueGluedDomain } from './rescue.ts';

export const MAX_INPUT_BYTES = 5 * 1024 * 1024;
export const MAX_EMAILS = 100_000;
export const OUTPUT_RENDER_LIMIT = 500;

export interface ExtractOptions {
  recognizeObfuscated?: boolean;
  maxCandidates?: number;
}

export interface DomainCount {
  domain: string;
  count: number;
}

export interface ExtractionResult {
  emails: string[];
  found: number;
  unique: number;
  duplicates: number;
  invalid: number;
  domains: DomainCount[];
  occurrences: Map<string, number>;
  invalidCandidates: string[];
}

export interface FilterOptions {
  contains: string;
  domain: string;
  exclude: string;
  sort: 'none' | 'az' | 'za';
  groupByDomain: boolean;
  providers?: readonly ProviderId[];
  refine?: boolean;
  hideFreeMail?: boolean;
}

export type Separator = 'comma' | 'pipe' | 'colon' | 'newline' | 'semicolon' | 'tab' | 'other';

export interface FormatOptions {
  separator: Separator;
  customSeparator: string;
  groupSize: number | null;
  lowercase: boolean;
}

const CANDIDATE_PATTERN = /[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9._-]+/gi;
const INVALID_CANDIDATE_PATTERN =
  /[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@@[A-Z0-9._-]+(?=$|[\s,;.!?)}\]])|[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+\s*@\s*[A-Z0-9._-]*(?=$|[\s,;.!?)}\]])|(?<![A-Z0-9.!#$%&'*+/=?^_`{|}~-])@[A-Z0-9._-]+(?=$|[\s,;.!?)}\]])/gi;
const LOCAL_PART_PATTERN = /^[A-Z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i;
const DOMAIN_LABEL_PATTERN = /^[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?$/i;
const DOMAIN_PATTERN =
  /^(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])$/i;
const OBSCURED_PATTERN =
  /([A-Z0-9.!#$%&'*+/=?^_`{|}~-]{1,64})\s*(?:\[at\]|\(at\)|\{at\}|\s+at\s+)\s*([A-Z0-9-]+(?:\s*(?:\[dot\]|\(dot\)|\{dot\}|\s+dot\s+)\s*[A-Z0-9-]+)+)/gi;
const DOT_TOKEN_PATTERN = /\s*(?:\[dot\]|\(dot\)|\{dot\}|\s+dot\s+)\s*/gi;

export function shouldUseWorker(byteLength: number, lineCount: number): boolean {
  return byteLength > 200 * 1024 || lineCount > 5000;
}

export class ExtractionLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExtractionLimitError';
  }
}

export function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

export function isValidEmail(value: string): boolean {
  if (value.length > 254) return false;
  const separatorIndex = value.lastIndexOf('@');
  if (separatorIndex <= 0 || separatorIndex === value.length - 1) return false;

  const local = value.slice(0, separatorIndex);
  const domain = value.slice(separatorIndex + 1);
  if (local.length > 64 || domain.length > 253) return false;
  if (!LOCAL_PART_PATTERN.test(local) || !isValidDomain(domain)) return false;

  return true;
}

export function isValidDomain(value: string): boolean {
  if (value.length > 253 || !DOMAIN_PATTERN.test(value)) return false;

  const labels = value.split('.');
  if (
    labels.some(
      (label) => label.length === 0 || label.length > 63 || !DOMAIN_LABEL_PATTERN.test(label),
    )
  ) {
    return false;
  }

  const topLevelDomain = labels.at(-1) ?? '';
  return topLevelDomain.length >= 2 && topLevelDomain.length <= 63;
}

function normalizeObfuscatedText(value: string): string {
  return value.replace(OBSCURED_PATTERN, (_match, local: string, domain: string) => {
    const normalizedDomain = domain.replace(DOT_TOKEN_PATTERN, '.');
    return `${local}@${normalizedDomain}`;
  });
}

function trimCandidate(value: string): string {
  return value.replace(/[.,;:!?)}\]]+$/g, '');
}

export function extractEmails(value: string, options: ExtractOptions = {}): ExtractionResult {
  if (getUtf8ByteLength(value) > MAX_INPUT_BYTES) {
    throw new ExtractionLimitError('Input is larger than the 5 MiB limit.');
  }

  const source = options.recognizeObfuscated ? normalizeObfuscatedText(value) : value;
  const matches = source.matchAll(CANDIDATE_PATTERN);
  const emails: string[] = [];
  const occurrences = new Map<string, number>();
  const invalidCandidateRecords: { candidate: string; index: number }[] = [];
  let found = 0;
  let invalid = 0;

  for (const match of matches) {
    const raw = match[0];
    const index = match.index ?? 0;
    const trimmed = trimCandidate(raw);
    const previousCharacter = source[index - 1] ?? '';
    const nextCharacter = source[index + raw.length] ?? '';
    const boundaryPattern = /[A-Z0-9.!#$%&'*+/=?^_`{|}~-]/i;

    if (boundaryPattern.test(previousCharacter) || /[A-Z0-9._-]/i.test(nextCharacter)) continue;
    if (!trimmed.includes('@')) continue;
    const rescued = rescueGluedDomain(trimmed, nextCharacter);
    const candidate = rescued !== trimmed && isValidEmail(rescued) ? rescued : trimmed;
    if (options.maxCandidates !== undefined && found + invalid >= options.maxCandidates) {
      throw new ExtractionLimitError(
        'More than 100,000 email candidates were found. Reduce the input and try again.',
      );
    }

    if (!isValidEmail(candidate)) {
      invalid += 1;
      invalidCandidateRecords.push({ candidate, index });
      continue;
    }

    found += 1;
    if (found > MAX_EMAILS) {
      throw new ExtractionLimitError(
        'More than 100,000 email addresses were found. Reduce the input and try again.',
      );
    }

    const key = candidate.toLocaleLowerCase('en-US');
    const previous = occurrences.get(key) ?? 0;
    occurrences.set(key, previous + 1);
    if (previous === 0) emails.push(candidate);
  }

  // A separate scanner reports malformed email-like input without changing
  // which valid addresses the established extraction expression recognizes.
  const knownInvalid = new Set(
    invalidCandidateRecords.map(({ candidate }) => candidate.toLocaleLowerCase('en-US')),
  );
  const additionalInvalidCandidates: { candidate: string; index: number }[] = [];
  for (const match of source.matchAll(INVALID_CANDIDATE_PATTERN)) {
    const candidate = trimCandidate((match[0] ?? '').trim());
    if (!candidate.includes('@') || isValidEmail(candidate)) continue;
    const key = candidate.toLocaleLowerCase('en-US');
    if (knownInvalid.has(key)) continue;
    additionalInvalidCandidates.push({ candidate, index: match.index ?? 0 });
    if (
      options.maxCandidates !== undefined &&
      found + invalid + additionalInvalidCandidates.length > options.maxCandidates
    ) {
      throw new ExtractionLimitError(
        'More than 100,000 email candidates were found. Reduce the input and try again.',
      );
    }
  }
  invalid += additionalInvalidCandidates.length;
  invalidCandidateRecords.push(...additionalInvalidCandidates);
  invalidCandidateRecords.sort((left, right) => left.index - right.index);
  const invalidCandidates = invalidCandidateRecords.map(({ candidate }) => candidate);

  if (options.maxCandidates !== undefined && found + invalid > options.maxCandidates) {
    throw new ExtractionLimitError(
      'More than 100,000 email candidates were found. Reduce the input and try again.',
    );
  }

  const domainCounts = new Map<string, number>();
  for (const email of emails) {
    const domain = (email.split('@').at(-1) ?? '').toLocaleLowerCase('en-US');
    domainCounts.set(domain, (domainCounts.get(domain) ?? 0) + 1);
  }

  const domains = Array.from(domainCounts, ([domain, count]) => ({ domain, count }));

  return {
    emails,
    found,
    unique: emails.length,
    duplicates: found - emails.length,
    invalid,
    domains,
    occurrences,
    invalidCandidates,
  };
}

function makeFilter(options: FilterOptions): (email: string) => boolean {
  const contains = options.contains.trim().toLocaleLowerCase('en-US');
  const domainFilter = options.domain.trim().toLocaleLowerCase('en-US');
  const exclude = options.exclude.trim().toLocaleLowerCase('en-US');
  const providers = options.providers ?? [];

  return (email) => {
    const normalized = email.toLocaleLowerCase('en-US');
    const domain = normalized.slice(normalized.lastIndexOf('@') + 1);
    return (
      (!contains || normalized.includes(contains)) &&
      (!domainFilter || domain.includes(domainFilter)) &&
      (!exclude || !normalized.includes(exclude)) &&
      (!options.refine || /^[^.]+\.[^.]+$/.test(domain)) &&
      matchesProviders(domain, providers) &&
      (!options.hideFreeMail || !isFreeMailDomain(domain))
    );
  };
}

export function filterEmails(emails: readonly string[], options: FilterOptions): string[] {
  let filtered = emails.filter(makeFilter(options));

  if (options.sort === 'az' || options.sort === 'za') {
    const direction = options.sort === 'az' ? 1 : -1;
    filtered = [...filtered].sort((left, right) => {
      const leftValue = left.toLocaleLowerCase('en-US');
      const rightValue = right.toLocaleLowerCase('en-US');
      if (leftValue < rightValue) return -1 * direction;
      if (leftValue > rightValue) return 1 * direction;
      return 0;
    });
  }

  if (options.groupByDomain) {
    const domainOrder = new Map<string, number>();
    emails.forEach((email, index) => {
      const domain = (email.split('@').at(-1) ?? '').toLocaleLowerCase('en-US');
      if (!domainOrder.has(domain)) domainOrder.set(domain, index);
    });

    filtered = filtered
      .map((email, index) => ({
        email,
        index,
        domain: (email.split('@').at(-1) ?? '').toLocaleLowerCase('en-US'),
      }))
      .sort((left, right) => {
        const domainDifference =
          (domainOrder.get(left.domain) ?? 0) - (domainOrder.get(right.domain) ?? 0);
        return domainDifference || left.index - right.index;
      })
      .map((item) => item.email);
  }

  return filtered;
}

export function summarizeFiltered(
  result: ExtractionResult,
  filtered: readonly string[],
  options: FilterOptions,
): ExtractionResult {
  const domainCounts = new Map<string, number>();
  let found = 0;
  // Summary domain order remains first-seen even when output is sorted.
  const selected = new Set(filtered);
  for (const email of result.emails) {
    if (!selected.has(email)) continue;
    const normalized = email.toLocaleLowerCase('en-US');
    found += result.occurrences.get(normalized) ?? 0;
    const domain = normalized.slice(normalized.lastIndexOf('@') + 1);
    domainCounts.set(domain, (domainCounts.get(domain) ?? 0) + 1);
  }
  const invalid = result.invalidCandidates.filter(makeFilter(options)).length;
  return {
    ...result,
    emails: [...filtered],
    found,
    unique: filtered.length,
    duplicates: found - filtered.length,
    invalid,
    domains: Array.from(domainCounts, ([domain, count]) => ({ domain, count })),
  };
}

export function getSeparator(separator: Separator, customSeparator: string): string {
  const separators: Record<Exclude<Separator, 'other'>, string> = {
    comma: ', ',
    pipe: ' | ',
    colon: ': ',
    newline: '\n',
    semicolon: '; ',
    tab: '\t',
  };
  return separator === 'other' ? customSeparator : separators[separator];
}

export function formatEmails(emails: readonly string[], options: FormatOptions): string {
  const values = options.lowercase
    ? emails.map((email) => email.toLocaleLowerCase('en-US'))
    : [...emails];
  const separator = getSeparator(options.separator, options.customSeparator);
  const groupSize = options.groupSize;

  if (groupSize === null || values.length <= groupSize) return values.join(separator);

  const groups: string[] = [];
  for (let index = 0; index < values.length; index += groupSize) {
    groups.push(values.slice(index, index + groupSize).join(separator));
  }
  return groups.join('\n\n');
}
