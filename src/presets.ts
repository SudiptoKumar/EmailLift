import { PROVIDER_IDS, type ProviderId } from './providers.ts';

export type PresetId = 'all' | 'clean' | 'personal' | 'business' | 'custom';

export interface PresetState {
  fixDomainTypos: boolean;
  hideRoleEmails: boolean;
  hideDisposable: boolean;
  refine: boolean;
  providers: readonly ProviderId[];
  hideFreeMail: boolean;
}

const PRESETS: Readonly<Record<Exclude<PresetId, 'custom'>, PresetState>> = {
  all: {
    fixDomainTypos: false,
    hideRoleEmails: false,
    hideDisposable: false,
    refine: false,
    providers: [],
    hideFreeMail: false,
  },
  clean: {
    fixDomainTypos: true,
    hideRoleEmails: true,
    hideDisposable: true,
    refine: true,
    providers: [],
    hideFreeMail: false,
  },
  personal: {
    fixDomainTypos: true,
    hideRoleEmails: true,
    hideDisposable: true,
    refine: true,
    providers: [...PROVIDER_IDS],
    hideFreeMail: false,
  },
  business: {
    fixDomainTypos: true,
    hideRoleEmails: false,
    hideDisposable: true,
    refine: true,
    providers: [],
    hideFreeMail: true,
  },
};

export function getPresetState(preset: Exclude<PresetId, 'custom'>): PresetState {
  const state = PRESETS[preset];
  return { ...state, providers: [...state.providers] };
}

export function identifyPreset(state: PresetState): PresetId {
  const selected = new Set(state.providers);
  for (const preset of ['all', 'clean', 'personal', 'business'] as const) {
    const candidate = PRESETS[preset];
    if (
      state.fixDomainTypos === candidate.fixDomainTypos &&
      state.hideRoleEmails === candidate.hideRoleEmails &&
      state.hideDisposable === candidate.hideDisposable &&
      state.refine === candidate.refine &&
      state.hideFreeMail === candidate.hideFreeMail &&
      selected.size === candidate.providers.length &&
      candidate.providers.every((provider) => selected.has(provider))
    ) {
      return preset;
    }
  }
  return 'custom';
}
