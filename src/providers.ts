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

const FREE_MAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'ymail.com',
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
  'gmx.com',
  'gmx.de',
  'gmx.net',
  'gmx.at',
  'gmx.ch',
  'gmx.fr',
  'zoho.com',
  'zoho.eu',
  'zoho.in',
  'mail.com',
  'yandex.com',
  'yandex.ru',
  'yandex.net',
  'yandex.by',
  'yandex.kz',
  'yandex.ua',
  'yandex.com.tr',
  'qq.com',
  '163.com',
  '126.com',
]);

export function isFreeMailDomain(domain: string): boolean {
  const normalized = domain.toLowerCase();
  return FREE_MAIL_DOMAINS.has(normalized) || /^yahoo\.(?:(?:co|com)\.)?[a-z]{2}$/.test(normalized);
}
