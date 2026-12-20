import {
  extractEmails,
  getUtf8ByteLength,
  MAX_EMAILS,
  MAX_INPUT_BYTES,
  type ExtractionResult,
} from './extractor.ts';

export const MAX_COMPARE_FILES = 10;
export const MAX_COMPARE_BYTES = MAX_INPUT_BYTES;

export interface CompareFile {
  id: number;
  file: File;
  isNew: boolean;
}

export interface CompareSource {
  isNew: boolean;
  result: ExtractionResult;
}

export interface CompareMetrics {
  found: number;
  duplicates: number;
  alreadyOld: number;
  newUnique: number;
  invalidNew: number;
  invalidOld: number;
}

export interface Comparison {
  metrics: CompareMetrics;
  result: ExtractionResult;
  newEmails: string[];
  oldEmails: string[];
  newOccurrences: Map<string, number>;
}

export interface CompareRequest {
  id: number;
  files: CompareFile[];
  paste: string;
  pasteIsNew: boolean;
  recognizeObfuscated: boolean;
  action: 'inspect' | 'compare';
}

export interface CompareOutcome {
  files: { id: number; count: number }[];
  skipped: number;
  comparison: Comparison | null;
}

export type CompareResponse =
  | { id: number; ok: true; outcome: CompareOutcome }
  | { id: number; ok: false; message: string };

const keyOf = (email: string): string => email.toLocaleLowerCase('en-US');

export function isCompareFile(file: Pick<File, 'name'>): boolean {
  return /\.(csv|txt)$/i.test(file.name);
}

export function validateCompareInput(files: readonly CompareFile[], paste: string): void {
  if (files.length > MAX_COMPARE_FILES) throw new Error('Choose up to 10 files.');
  const ids = new Set<number>();
  let bytes = getUtf8ByteLength(paste);
  for (const entry of files) {
    if (ids.has(entry.id)) throw new Error('Duplicate source identifier.');
    ids.add(entry.id);
    if (!isCompareFile(entry.file)) {
      throw new Error('Choose CSV or TXT files only.');
    }
    if (entry.file.size > MAX_INPUT_BYTES) throw new Error('Each file must be 5 MiB or smaller.');
    bytes += entry.file.size;
  }
  if (bytes > MAX_COMPARE_BYTES) {
    throw new Error('Combined files and pasted text must be 5 MiB or smaller.');
  }
}

export function compareSources(sources: readonly CompareSource[]): Comparison {
  if (!sources.some((source) => source.isNew)) throw new Error('Select a NEW source.');
  const old = new Set<string>();
  const oldEmails: string[] = [];
  let found = 0;
  let invalidNew = 0;
  let invalidOld = 0;
  let candidates = 0;
  for (const source of sources) {
    candidates += source.result.found + source.result.invalid;
    if (candidates > MAX_EMAILS)
      throw new Error('More than 100,000 email candidates across sources.');
    if (source.isNew) {
      found += source.result.found;
      invalidNew += source.result.invalid;
    } else {
      invalidOld += source.result.invalid;
      for (const email of source.result.emails) {
        const key = keyOf(email);
        if (!old.has(key)) oldEmails.push(email);
        old.add(key);
      }
    }
  }
  const seen = new Set<string>();
  const newEmails: string[] = [];
  const newOccurrences = new Map<string, number>();
  let alreadyOld = 0;
  for (const source of sources) {
    if (!source.isNew) continue;
    for (const email of source.result.emails) {
      const key = keyOf(email);
      const amount = source.result.occurrences.get(key) ?? 1;
      newOccurrences.set(key, (newOccurrences.get(key) ?? 0) + amount);
      if (!seen.has(key)) {
        seen.add(key);
        newEmails.push(email);
      }
    }
  }
  const emails = newEmails.filter((email) => {
    const existing = old.has(keyOf(email));
    if (existing) alreadyOld += 1;
    return !existing;
  });
  const occurrences = new Map<string, number>();
  const domains = new Map<string, number>();
  let retainedFound = 0;
  for (const email of emails) {
    const key = keyOf(email);
    const amount = newOccurrences.get(key) ?? 1;
    occurrences.set(key, amount);
    retainedFound += amount;
    const domain = key.slice(key.lastIndexOf('@') + 1);
    domains.set(domain, (domains.get(domain) ?? 0) + 1);
  }
  return {
    metrics: {
      found,
      duplicates: found - seen.size,
      alreadyOld,
      newUnique: emails.length,
      invalidNew,
      invalidOld,
    },
    result: {
      emails,
      found: retainedFound,
      unique: emails.length,
      duplicates: retainedFound - emails.length,
      invalid: 0,
      occurrences,
      invalidCandidates: [],
      domains: Array.from(domains, ([domain, count]) => ({ domain, count })),
    },
    newEmails,
    oldEmails,
    newOccurrences,
  };
}

interface CachedFile {
  digest: string;
  obfuscated: boolean;
  result: ExtractionResult;
}

export class CompareEngine {
  private cache = new Map<number, CachedFile>();

  async process(request: CompareRequest): Promise<CompareOutcome> {
    validateCompareInput(request.files, request.paste);
    const requestedIds = new Set(request.files.map((entry) => entry.id));
    for (const id of this.cache.keys()) if (!requestedIds.has(id)) this.cache.delete(id);

    const sources: CompareSource[] = [];
    const files: CompareOutcome['files'] = [];
    const digests = new Set<string>();
    let skipped = 0;
    let candidates = 0;
    const append = (result: ExtractionResult, isNew: boolean): void => {
      candidates += result.found + result.invalid;
      if (candidates > MAX_EMAILS)
        throw new Error('More than 100,000 email candidates across sources.');
      sources.push({ result, isNew });
    };
    for (const entry of request.files) {
      let cached = this.cache.get(entry.id);
      if (!cached || cached.obfuscated !== request.recognizeObfuscated) {
        let bytes: ArrayBuffer;
        try {
          bytes = await entry.file.arrayBuffer();
        } catch {
          throw new Error('A file could not be read. Your existing files are unchanged.');
        }
        const digest = Array.from(
          new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
          (value) => value.toString(16).padStart(2, '0'),
        ).join('');
        // Deduplicate byte-identical uploads before scanning their contents.
        if (digests.has(digest)) {
          skipped += 1;
          this.cache.delete(entry.id);
          continue;
        }
        let text: string;
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
          if (text.includes('\u0000')) throw new Error('Binary file');
        } catch {
          throw new Error('Use UTF-8 encoded CSV or TXT files.');
        }
        cached = {
          digest,
          obfuscated: request.recognizeObfuscated,
          result: extractEmails(text, {
            recognizeObfuscated: request.recognizeObfuscated,
            maxCandidates: MAX_EMAILS,
          }),
        };
        this.cache.set(entry.id, cached);
      }
      if (digests.has(cached.digest)) {
        skipped += 1;
        this.cache.delete(entry.id);
        continue;
      }
      digests.add(cached.digest);
      append(cached.result, entry.isNew);
      files.push({ id: entry.id, count: cached.result.found });
    }
    if (request.paste.trim()) {
      append(
        extractEmails(request.paste, {
          recognizeObfuscated: request.recognizeObfuscated,
          maxCandidates: MAX_EMAILS,
        }),
        request.pasteIsNew,
      );
    }
    return {
      files,
      skipped,
      comparison: request.action === 'compare' ? compareSources(sources) : null,
    };
  }
}
