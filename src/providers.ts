export const PROVIDER_IDS = [
  'gmail',
  'yahoo',
  'outlook',
  'hotmail',
  'icloud',
  'proton',
  'aol',
  'live',
] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

const domains: Record<ProviderId, readonly string[]> = {
  gmail: ['gmail.com', 'googlemail.com'],
  yahoo: ['yahoo.com'],
  outlook: ['outlook.com'],
  hotmail: ['hotmail.com'],
  icloud: ['icloud.com', 'me.com', 'mac.com'],
  proton: ['proton.me', 'protonmail.com'],
  aol: ['aol.com'],
  live: ['live.com', 'msn.com'],
};

export function isProviderId(value: string | undefined): value is ProviderId {
  return PROVIDER_IDS.some((provider) => provider === value);
}

export function matchesProvider(domain: string, provider: ProviderId): boolean {
  const normalized = domain.toLowerCase();
  // Regional Yahoo addresses use country suffixes, not arbitrary subdomains.
  return (
    domains[provider].includes(normalized) ||
    (provider === 'yahoo' && /^yahoo\.(?:(?:co|com)\.)?[a-z]{2}$/.test(normalized))
  );
}

export function matchesProviders(domain: string, selected: readonly ProviderId[]): boolean {
  return selected.length === 0 || selected.some((provider) => matchesProvider(domain, provider));
}

export function countLabel(count: number, singular: string, plural = singular + 's'): string {
  return `${count.toLocaleString('en-US')} ${count === 1 ? singular : plural}`;
}
