import { isValidDomain, isValidEmail, type ExtractionResult } from './extractor.ts';
import type { Comparison } from './compare.ts';

export interface QualitySettings {
  fixDomainTypos: boolean;
  hideRoleEmails: boolean;
  hideDisposable: boolean;
  suppressionText: string;
}

export interface QualityCounts {
  fixed: number;
  suppressionRemoved: number;
  roleHidden: number;
  disposableHidden: number;
}

export interface QualityResult {
  result: ExtractionResult;
  counts: QualityCounts;
}

export interface ComparisonQualityResult {
  comparison: Comparison;
  fixed: number;
}

export interface SuppressionRules {
  emails: ReadonlySet<string>;
  domains: ReadonlySet<string>;
}

const KNOWN_DOMAINS = [
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.uk',
  'yahoo.fr',
  'yahoo.de',
  'yahoo.ca',
  'yahoo.com.au',
  'yahoo.co.in',
  'yahoo.co.jp',
  'yahoo.es',
  'yahoo.it',
  'yahoo.com.br',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'aol.com',
  'ymail.com',
  'gmx.com',
  'gmx.net',
  'gmx.de',
  'zoho.com',
  'mail.com',
  'yandex.com',
  'yandex.ru',
  'qq.com',
  '163.com',
  '126.com',
] as const;

const KNOWN_DOMAIN_SET = new Set<string>(KNOWN_DOMAINS);
const KNOWN_COM_LABELS = new Set(
  KNOWN_DOMAINS.filter((domain) => domain.endsWith('.com')).map((domain) => domain.slice(0, -4)),
);
const ROLE_LOCAL_PARTS = new Set([
  'info',
  'support',
  'sales',
  'contact',
  'hello',
  'admin',
  'office',
  'team',
  'booking',
  'bookings',
  'owner',
  'webmaster',
  'postmaster',
  'abuse',
  'noreply',
  'no-reply',
  'donotreply',
  'marketing',
  'hr',
  'jobs',
  'careers',
  'billing',
  'help',
  'service',
  'enquiries',
  'inquiries',
  'reception',
  'reservations',
  'orders',
  'returns',
  'privacy',
  'legal',
  'security',
  'press',
  'media',
  'partners',
  'affiliates',
  'newsletter',
  'subscribe',
  'unsubscribe',
]);

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'guerrillamail.com',
  'guerrillamailblock.com',
  'sharklasers.com',
  'grr.la',
  'pokemail.net',
  'spam4.me',
  'bccto.me',
  'chogmail.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'yopmail.com',
  'throwawaymail.com',
  'getnada.com',
  'nada.email',
  'maildrop.cc',
  'fakeinbox.com',
  'mintemail.com',
  'trashmail.com',
  'mytemp.email',
  'emailondeck.com',
  'mohmal.com',
  'tempinbox.com',
  'spamgourmet.com',
  'mailnesia.com',
  'dispostable.com',
  'inboxkitten.com',
  'deadaddress.com',
  'mailcatch.com',
  'tempemail.co',
  'tempmailo.com',
  'moakt.com',
  'tmpmail.org',
  'tmpeml.com',
  'disposablemail.com',
  'mailtemp.info',
  'tempail.com',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamail.de',
  'spam.la',
  'meltmail.com',
  'tempemail.net',
  'fakemailgenerator.com',
  'emailfake.com',
  'generator.email',
  'temp-mail.io',
  'minuteinbox.com',
  'harakirimail.com',
  'incognitomail.org',
]);

export const DEFAULT_QUALITY_SETTINGS: QualitySettings = {
  fixDomainTypos: true,
  hideRoleEmails: false,
  hideDisposable: false,
  suppressionText: '',
};

function oneInsertionDeletionOrTransposition(left: string, right: string): boolean {
  if (left === right) return false;
  if (Math.abs(left.length - right.length) > 1) return false;

  if (left.length === right.length) {
    let first = -1;
    let second = -1;
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] !== right[index]) {
        if (first === -1) first = index;
        else if (second === -1) second = index;
        else return false;
      }
    }
    return second === first + 1 && left[first] === right[second] && left[second] === right[first];
  }

  const shorter = left.length < right.length ? left : right;
  const longer = left.length < right.length ? right : left;
  let shortIndex = 0;
  let longIndex = 0;
  let skipped = false;
  while (shortIndex < shorter.length && longIndex < longer.length) {
    if (shorter[shortIndex] === longer[longIndex]) {
      shortIndex += 1;
      longIndex += 1;
    } else if (!skipped) {
      skipped = true;
      longIndex += 1;
    } else {
      return false;
    }
  }
  return true;
}

function fixKnownDomainTypoUnchecked(email: string): { email: string; fixed: boolean } {
  const at = email.lastIndexOf('@');
  if (at <= 0 || at === email.length - 1) return { email, fixed: false };
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLocaleLowerCase('en-US');
  if (KNOWN_DOMAIN_SET.has(domain)) return { email, fixed: false };

  const lastDot = domain.lastIndexOf('.');
  const label = domain.slice(0, lastDot);
  const suffix = domain.slice(lastDot + 1);
  if (['con', 'cm', 'co'].includes(suffix) && KNOWN_COM_LABELS.has(label)) {
    return { email: `${local}@${label}.com`, fixed: true };
  }

  const candidates = KNOWN_DOMAINS.filter((known) => {
    const knownDot = known.lastIndexOf('.');
    const knownLabel = known.slice(0, knownDot);
    const knownSuffix = known.slice(knownDot + 1);
    return suffix === knownSuffix && oneInsertionDeletionOrTransposition(label, knownLabel);
  });
  if (candidates.length !== 1) return { email, fixed: false };
  return { email: `${local}@${candidates[0]}`, fixed: true };
}

export function fixKnownDomainTypo(email: string): { email: string; fixed: boolean } {
  return isValidEmail(email) ? fixKnownDomainTypoUnchecked(email) : { email, fixed: false };
}

export function parseSuppressionList(value: string): SuppressionRules {
  const emails = new Set<string>();
  const domains = new Set<string>();
  const tokens = value.split(/[\r\n,;\t]+/);

  for (const rawToken of tokens) {
    const token = rawToken
      .trim()
      .replace(/^["'`]+|["'`,;]+$/g, '')
      .replace(/^[-*]\s*/, '')
      .replace(/[.,;:!?)}\]]+$/g, '')
      .trim();
    if (!token) continue;

    const normalized = token.toLocaleLowerCase('en-US');
    if (isValidEmail(normalized)) {
      emails.add(normalized);
      continue;
    }

    const domain = normalized.startsWith('@') ? normalized.slice(1) : normalized;
    if (isValidDomain(domain)) domains.add(domain);
  }

  return { emails, domains };
}

export function isSuppressed(email: string, rules: SuppressionRules): boolean {
  const normalized = email.toLocaleLowerCase('en-US');
  const domain = normalized.slice(normalized.lastIndexOf('@') + 1);
  return rules.emails.has(normalized) || rules.domains.has(domain);
}

export function isRoleEmail(email: string): boolean {
  const local = email.slice(0, email.lastIndexOf('@')).toLocaleLowerCase('en-US');
  const base = local.split('+', 1)[0] ?? '';
  return ROLE_LOCAL_PARTS.has(base);
}

export function isDisposableEmail(email: string): boolean {
  const domain = email.slice(email.lastIndexOf('@') + 1).toLocaleLowerCase('en-US');
  if (DISPOSABLE_DOMAINS.has(domain)) return true;
  let separator = domain.indexOf('.');
  while (separator !== -1) {
    if (DISPOSABLE_DOMAINS.has(domain.slice(separator + 1))) return true;
    separator = domain.indexOf('.', separator + 1);
  }
  return false;
}

function buildResult(
  source: ExtractionResult,
  emails: string[],
  occurrences: Map<string, number>,
): ExtractionResult {
  const domains = new Map<string, number>();
  let found = 0;
  for (const email of emails) {
    const key = email.toLocaleLowerCase('en-US');
    found += occurrences.get(key) ?? 1;
    const domain = key.slice(key.lastIndexOf('@') + 1);
    domains.set(domain, (domains.get(domain) ?? 0) + 1);
  }
  return {
    ...source,
    emails,
    found,
    unique: emails.length,
    duplicates: Math.max(0, found - emails.length),
    occurrences,
    domains: Array.from(domains, ([domain, count]) => ({ domain, count })),
  };
}

export function applyQualitySettings(
  source: ExtractionResult,
  settings: QualitySettings,
  fixedCountOverride?: number,
): QualityResult {
  const counts: QualityCounts = {
    fixed: 0,
    suppressionRemoved: 0,
    roleHidden: 0,
    disposableHidden: 0,
  };
  const deduped: string[] = [];
  const occurrences = new Map<string, number>();
  const fixedKeys = new Set<string>();

  for (const original of source.emails) {
    const correction = settings.fixDomainTypos
      ? fixKnownDomainTypoUnchecked(original)
      : { email: original, fixed: false };
    const email = correction.email;
    const key = email.toLocaleLowerCase('en-US');
    const originalKey = original.toLocaleLowerCase('en-US');
    if (correction.fixed) fixedKeys.add(originalKey);
    const amount = source.occurrences.get(originalKey) ?? 1;
    if (!occurrences.has(key)) deduped.push(email);
    occurrences.set(key, (occurrences.get(key) ?? 0) + amount);
  }
  counts.fixed = fixedCountOverride ?? fixedKeys.size;

  const suppression = parseSuppressionList(settings.suppressionText);
  const afterSuppression = deduped.filter((email) => {
    const removed = isSuppressed(email, suppression);
    if (removed) counts.suppressionRemoved += 1;
    return !removed;
  });
  const afterRoles = afterSuppression.filter((email) => {
    const hidden = settings.hideRoleEmails && isRoleEmail(email);
    if (hidden) counts.roleHidden += 1;
    return !hidden;
  });
  const afterDisposable = afterRoles.filter((email) => {
    const hidden = settings.hideDisposable && isDisposableEmail(email);
    if (hidden) counts.disposableHidden += 1;
    return !hidden;
  });
  const retainedOccurrences = new Map<string, number>();
  for (const email of afterDisposable) {
    const key = email.toLocaleLowerCase('en-US');
    retainedOccurrences.set(key, occurrences.get(key) ?? 1);
  }

  return {
    result: buildResult(source, afterDisposable, retainedOccurrences),
    counts,
  };
}

export function applyComparisonTypoFix(
  source: Comparison,
  enabled: boolean,
): ComparisonQualityResult {
  if (!enabled) return { comparison: source, fixed: 0 };

  const fixedOld = new Set<string>();
  const oldEmails = source.oldEmails.map((email) => {
    const correction = fixKnownDomainTypoUnchecked(email);
    if (correction.fixed) fixedOld.add(email.toLocaleLowerCase('en-US'));
    return correction.email;
  });
  const oldSet = new Set(oldEmails.map((email) => email.toLocaleLowerCase('en-US')));
  const fixedNew = new Set<string>();
  const newEmails: string[] = [];
  const newOccurrences = new Map<string, number>();
  for (const original of source.newEmails) {
    const correction = fixKnownDomainTypoUnchecked(original);
    if (correction.fixed) fixedNew.add(original.toLocaleLowerCase('en-US'));
    const email = correction.email;
    const key = email.toLocaleLowerCase('en-US');
    if (!newOccurrences.has(key)) newEmails.push(email);
    const originalKey = original.toLocaleLowerCase('en-US');
    newOccurrences.set(
      key,
      (newOccurrences.get(key) ?? 0) + (source.newOccurrences.get(originalKey) ?? 1),
    );
  }

  let alreadyOld = 0;
  const emails = newEmails.filter((email) => {
    const matched = oldSet.has(email.toLocaleLowerCase('en-US'));
    if (matched) alreadyOld += 1;
    return !matched;
  });
  const occurrences = new Map<string, number>();
  const domains = new Map<string, number>();
  let retainedFound = 0;
  for (const email of emails) {
    const key = email.toLocaleLowerCase('en-US');
    const amount = newOccurrences.get(key) ?? 1;
    occurrences.set(key, amount);
    retainedFound += amount;
    const domain = key.slice(key.lastIndexOf('@') + 1);
    domains.set(domain, (domains.get(domain) ?? 0) + 1);
  }

  const found = source.metrics.found;
  const comparison: Comparison = {
    metrics: {
      ...source.metrics,
      duplicates: found - newEmails.length,
      alreadyOld,
      newUnique: emails.length,
    },
    result: {
      ...source.result,
      emails,
      found: retainedFound,
      unique: emails.length,
      duplicates: retainedFound - emails.length,
      occurrences,
      domains: Array.from(domains, ([domain, count]) => ({ domain, count })),
    },
    newEmails,
    oldEmails,
    newOccurrences,
  };
  return { comparison, fixed: fixedOld.size + fixedNew.size };
}
