// Longest supported suffix first; .com must win over .co.
const RESCUE_SUFFIXES = ['com', 'net', 'org', 'edu', 'gov', 'io', 'me', 'co'] as const;
const EXACT_PROVIDER_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'proton.me',
  'aol.com',
  'live.com',
]);

// IANA root-zone list, version 2026121800, downloaded 2026-12-18.
// https://data.iana.org/TLD/tlds-alpha-by-domain.txt
// Only longer registered ASCII labels beginning with a supported suffix are needed.
const REGISTERED_ALTERNATIVES = [
  'coach',
  'codes',
  'coffee',
  'college',
  'cologne',
  'commbank',
  'community',
  'company',
  'compare',
  'computer',
  'comsec',
  'condos',
  'construction',
  'consulting',
  'contact',
  'contractors',
  'cooking',
  'cool',
  'coop',
  'corsica',
  'country',
  'coupon',
  'coupons',
  'courses',
  'education',
  'med',
  'media',
  'meet',
  'melbourne',
  'meme',
  'memorial',
  'men',
  'menu',
  'merck',
  'merckmsd',
  'netbank',
  'netflix',
  'network',
  'organic',
] as const;

/**
 * Trim alphabetic junk from the final domain label only. Existing or ambiguous
 * registered extensions, numeric/hyphenated suffixes and the local part stay intact.
 */
export function rescueGluedDomain(candidate: string, nextCharacter = ''): string {
  if (nextCharacter === '@' || /[\p{L}\p{N}\p{M}]/u.test(nextCharacter)) return candidate;
  const at = candidate.lastIndexOf('@');
  const dot = candidate.lastIndexOf('.');
  if (at <= 0 || dot <= at + 1) return candidate;

  const label = candidate.slice(dot + 1).toLowerCase();
  if (!/^[a-z]+$/.test(label)) return candidate;
  if (RESCUE_SUFFIXES.some((suffix) => label === suffix)) return candidate;

  const prefix = RESCUE_SUFFIXES.find((suffix) => label.startsWith(suffix));
  if (!prefix) return candidate;

  // Never change a complete registered extension, even on a provider-like name.
  if (REGISTERED_ALTERNATIVES.some((tld) => label === tld)) return candidate;

  const rescued = candidate.slice(0, dot + 1 + prefix.length);
  // A named exact provider is a stronger signal than a generic common suffix.
  // For example proton.menow is not registered and proton.me is a known domain.
  if (EXACT_PROVIDER_DOMAINS.has(rescued.slice(at + 1).toLowerCase())) return rescued;

  // Avoid both longer registered prefixes (e.g. companyjunk) and incomplete
  // prefixes of registered alternatives (e.g. comput) rather than guessing.
  if (REGISTERED_ALTERNATIVES.some((tld) => label.startsWith(tld) || tld.startsWith(label))) {
    return candidate;
  }

  return rescued;
}
