import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  extractEmails,
  filterEmails,
  formatEmails,
  getUtf8ByteLength,
  MAX_INPUT_BYTES,
  OUTPUT_RENDER_LIMIT,
  shouldUseWorker,
  summarizeFiltered,
  type ExtractionResult,
  type FilterOptions,
  type FormatOptions,
  type Separator,
} from './extractor.ts';
import { SAMPLE_TEXT } from './sample.ts';
import { CompareUI } from './compare-ui.ts';
import type { Comparison } from './compare.ts';
import { getLimitPresentation } from './limits.ts';
import { downloadFilename } from './download-name.ts';
import { icon } from './icons.ts';
import { countLabel, isProviderId, type ProviderId } from './providers.ts';
import { getPresetState, identifyPreset, type PresetId, type PresetState } from './presets.ts';
import {
  applyComparisonTypoFix,
  applyQualitySettings,
  DEFAULT_QUALITY_SETTINGS,
  type QualityCounts,
  type QualitySettings,
} from './quality.ts';

interface EmailLiftExportPlugin {
  saveFile(options: {
    content: string;
    filename: string;
    mimeType: string;
  }): Promise<{ saved: boolean; filename: string }>;
}

const nativeExport = registerPlugin<EmailLiftExportPlugin>('EmailLiftExport');

interface WorkerRequest {
  id: number;
  text: string;
  options: { recognizeObfuscated: boolean };
}

interface WorkerSuccess {
  id: number;
  ok: true;
  result: ExtractionResult;
}

interface WorkerFailure {
  id: number;
  ok: false;
  message: string;
}

type WorkerResponse = WorkerSuccess | WorkerFailure;

const byId = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing required interface element: ${id}`);
  return element as T;
};

const sourceText = byId<HTMLTextAreaElement>('source-text');
const outputText = byId<HTMLTextAreaElement>('output-text');
const fileInput = byId<HTMLInputElement>('file-input');
const inputPanel = byId<HTMLElement>('input-panel');
const statusMessage = byId<HTMLParagraphElement>('status-message');
const extractButton = byId<HTMLButtonElement>('extract-button');
const copyButton = byId<HTMLButtonElement>('copy-button');
const selectAllButton = byId<HTMLButtonElement>('select-all-button');
const downloadTxtButton = byId<HTMLButtonElement>('download-txt-button');
const downloadCsvButton = byId<HTMLButtonElement>('download-csv-button');
const downloadToast = byId<HTMLDivElement>('download-toast');
const downloadToastFile = byId<HTMLSpanElement>('download-toast-file');
const downloadToastTitle = byId<HTMLElement>('download-toast-title');
const renderLimitRow = byId<HTMLDivElement>('render-limit-row');
const renderLimitLabel = byId<HTMLSpanElement>('render-limit-label');
const showAllButton = byId<HTMLButtonElement>('show-all-button');
const domainList = byId<HTMLUListElement>('domain-list');
const statsGrid = byId<HTMLDivElement>('stats-grid');
const domainLimitRow = byId<HTMLDivElement>('domain-limit-row');
const domainLimitLabel = byId<HTMLSpanElement>('domain-limit-label');
const showAllDomainsButton = byId<HTMLButtonElement>('show-all-domains-button');
const confirmDialog = byId<HTMLDialogElement>('confirm-dialog');
const confirmTitle = byId<HTMLHeadingElement>('confirm-title');
const confirmCopy = byId<HTMLParagraphElement>('confirm-copy');
const acceptConfirmButton = byId<HTMLButtonElement>('accept-confirm-button');
const cancelConfirmButton = byId<HTMLButtonElement>('cancel-confirm-button');

const separatorSelect = byId<HTMLSelectElement>('separator-select');
const customSeparatorInput = byId<HTMLInputElement>('custom-separator');
const sortButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-sort]'));
const groupSizeInput = byId<HTMLInputElement>('group-size');
const lowercaseToggle = byId<HTMLInputElement>('lowercase-toggle');
const groupDomainToggle = byId<HTMLInputElement>('group-domain-toggle');
const containsFilter = byId<HTMLInputElement>('contains-filter');
const domainFilter = byId<HTMLInputElement>('domain-filter');
const excludeFilter = byId<HTMLInputElement>('exclude-filter');
const obfuscatedToggle = byId<HTMLInputElement>('obfuscated-toggle');
const providerButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-provider]'));
const clearProvidersButton = byId<HTMLButtonElement>('clear-providers');
const selectedProviders = new Set<ProviderId>();
const refineButton = byId<HTMLButtonElement>('refine-toggle');
const qualityButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-quality]'));
const presetButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-preset]'));
const presetMenuButton = byId<HTMLButtonElement>('preset-menu-button');
const presetMenu = byId<HTMLDivElement>('preset-menu');
const presetMenuButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-preset-menu]'),
);
let hideFreeMail = false;
const qualitySwitches = {
  fixDomainTypos: byId<HTMLInputElement>('fix-domain-typos-toggle'),
  hideRoleEmails: byId<HTMLInputElement>('hide-role-emails-toggle'),
  hideDisposable: byId<HTMLInputElement>('hide-disposable-toggle'),
};
const qualityCountElements = {
  fixed: byId<HTMLSpanElement>('fixed-count'),
  roleHidden: byId<HTMLSpanElement>('role-hidden-count'),
  disposableHidden: byId<HTMLSpanElement>('disposable-hidden-count'),
  suppressionRemoved: byId<HTMLOutputElement>('suppression-removed-count'),
};
const suppressionText = byId<HTMLTextAreaElement>('suppression-text');
const suppressionFileInput = byId<HTMLInputElement>('suppression-file-input');
const suppressionImportButton = byId<HTMLButtonElement>('suppression-import');
const suppressionClearButton = byId<HTMLButtonElement>('suppression-clear');
const invalidSection = byId<HTMLElement>('invalid-section');
const invalidList = byId<HTMLUListElement>('invalid-list');
const invalidCount = byId<HTMLOutputElement>('invalid-count');
const invalidLimitRow = byId<HTMLDivElement>('invalid-limit-row');
const invalidLimitLabel = byId<HTMLSpanElement>('invalid-limit-label');
const showAllInvalidButton = byId<HTMLButtonElement>('show-all-invalid-button');
let qualitySettings: QualitySettings = { ...DEFAULT_QUALITY_SETTINGS };
let showAllInvalid = false;
let refineEnabled = false;

function currentPresetState(): PresetState {
  return {
    fixDomainTypos: qualitySettings.fixDomainTypos,
    hideRoleEmails: qualitySettings.hideRoleEmails,
    hideDisposable: qualitySettings.hideDisposable,
    refine: refineEnabled,
    providers: [...selectedProviders],
    hideFreeMail,
  };
}

function activePreset(): PresetId {
  return identifyPreset(currentPresetState());
}

function syncPresetButtons(): void {
  const active = activePreset();
  for (const button of presetButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.preset === active));
  }
  for (const button of presetMenuButtons) {
    button.setAttribute('aria-checked', String(button.dataset.presetMenu === active));
  }
  presetMenuButton.setAttribute('aria-label', `Presets: ${active}`);
  presetMenuButton.title = `Presets: ${active}`;
}

function closePresetMenu(): void {
  presetMenu.hidden = true;
  presetMenuButton.setAttribute('aria-expanded', 'false');
}

function applyPreset(preset: Exclude<PresetId, 'custom'>): void {
  const state = getPresetState(preset);
  qualitySettings = {
    ...qualitySettings,
    fixDomainTypos: state.fixDomainTypos,
    hideRoleEmails: state.hideRoleEmails,
    hideDisposable: state.hideDisposable,
  };
  refineEnabled = state.refine;
  hideFreeMail = state.hideFreeMail;
  selectedProviders.clear();
  for (const provider of state.providers) selectedProviders.add(provider);
  syncProviderButtons();
  refreshVisibleOutput();
}

function syncProviderButtons(): void {
  for (const button of providerButtons) {
    const provider = button.dataset.provider;
    button.setAttribute(
      'aria-pressed',
      String(isProviderId(provider) && selectedProviders.has(provider)),
    );
  }
  refineButton.setAttribute('aria-pressed', String(refineEnabled));
  for (const button of qualityButtons) {
    const key = button.dataset.quality as keyof Pick<
      QualitySettings,
      'fixDomainTypos' | 'hideRoleEmails' | 'hideDisposable'
    >;
    button.setAttribute('aria-pressed', String(qualitySettings[key]));
  }
  for (const [key, control] of Object.entries(qualitySwitches) as [
    keyof typeof qualitySwitches,
    HTMLInputElement,
  ][]) {
    control.checked = qualitySettings[key];
  }
  syncPresetButtons();
  clearProvidersButton.hidden = activePreset() === 'all';
}

byId<HTMLSpanElement>('import-icon').innerHTML = icon('upload', 16);
byId<HTMLSpanElement>('copy-icon').innerHTML = icon('copy', 16);

let currentResult: ExtractionResult | null = null;
let currentComparison: Comparison | null = null;
let currentSummary: ExtractionResult | null = null;
let currentFilteredEmails: string[] = [];
let currentFormattedOutput = '';
let showAllOutput = false;
let showAllDomains = false;
let pendingConfirmation: (() => void) | null = null;
let workerRequestId = 0;
let activeWorker: Worker | null = null;
type Mode = 'extract' | 'compare';
let mode: Mode = 'extract';
let importEpoch = 0;

interface ModeState {
  result: ExtractionResult | null;
  comparison: Comparison | null;
  filters: FilterOptions;
  separator: string;
  customSeparator: string;
  groupSize: string;
  lowercase: boolean;
  obfuscated: boolean;
  showAllOutput: boolean;
  showAllDomains: boolean;
  settingsOpen: boolean;
  domainsOpen: boolean;
  quality: QualitySettings;
  showAllInvalid: boolean;
  status: string;
  kind: 'normal' | 'success' | 'warning' | 'error';
}

const modeState: Partial<Record<Mode, ModeState>> = {};

const statElements = {
  found: byId<HTMLOutputElement>('stat-found'),
  unique: byId<HTMLOutputElement>('stat-unique'),
  duplicates: byId<HTMLOutputElement>('stat-duplicates'),
  invalid: byId<HTMLOutputElement>('stat-invalid'),
  domains: byId<HTMLOutputElement>('stat-domains'),
};

const compareStatsElements = {
  panel: byId<HTMLDivElement>('compare-stats'),
  found: byId<HTMLOutputElement>('compare-found'),
  duplicates: byId<HTMLOutputElement>('compare-duplicates'),
  old: byId<HTMLOutputElement>('compare-old'),
  unique: byId<HTMLOutputElement>('compare-unique'),
};

function updateCompareMetrics(comparison: Comparison | null): void {
  compareStatsElements.panel.hidden = comparison === null || mode !== 'compare';
  if (!comparison) return;
  compareStatsElements.found.value = String(comparison.metrics.found);
  compareStatsElements.duplicates.value = String(comparison.metrics.duplicates);
  compareStatsElements.old.value = String(comparison.metrics.alreadyOld);
  compareStatsElements.unique.value = String(comparison.metrics.newUnique);
}

function setStatus(
  message: string,
  kind: 'normal' | 'success' | 'warning' | 'error' = 'normal',
): void {
  statusMessage.textContent = message;
  statusMessage.dataset.kind = kind;
  statusMessage.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  statusMessage.setAttribute('aria-live', kind === 'error' ? 'assertive' : 'polite');
}

function setProcessing(processing: boolean): void {
  document.documentElement.classList.toggle('is-processing', processing);
  extractButton.disabled = processing;
  extractButton.setAttribute('aria-busy', String(processing));
  byId<HTMLSpanElement>('output-state').textContent = processing
    ? 'Processing'
    : currentResult
      ? 'Complete'
      : 'Ready';
}

function updateCharacterCount(): void {
  const count = sourceText.value.length;
  byId<HTMLSpanElement>('character-count').textContent = `${count.toLocaleString(
    'en-US',
  )} characters`;
}

function updateStats(result: ExtractionResult | null): void {
  statsGrid.hidden = result === null || mode === 'compare';
  statElements.found.value = String(result?.found ?? 0);
  statElements.unique.value = String(result?.unique ?? 0);
  statElements.duplicates.value = String(result?.duplicates ?? 0);
  statElements.invalid.value = String(result?.invalid ?? 0);
  statElements.domains.value = String(result?.domains.length ?? 0);
  byId<HTMLSpanElement>('unique-badge').textContent = `${(result?.unique ?? 0).toLocaleString(
    'en-US',
  )} ${mode === 'compare' ? 'new' : 'unique'}`;
  byId<HTMLSpanElement>('domain-summary-count').textContent = String(result?.domains.length ?? 0);
}

function updateQualityCounts(counts: QualityCounts): void {
  qualityCountElements.fixed.textContent = counts.fixed > 0 ? `${counts.fixed} fixed` : '';
  qualityCountElements.roleHidden.textContent =
    counts.roleHidden > 0 ? `${counts.roleHidden} hidden` : '';
  qualityCountElements.disposableHidden.textContent =
    counts.disposableHidden > 0 ? `${counts.disposableHidden} hidden` : '';
  qualityCountElements.suppressionRemoved.value = String(counts.suppressionRemoved);
}

function renderInvalidCandidates(result: ExtractionResult | null): void {
  invalidSection.hidden = mode !== 'extract';
  invalidList.replaceChildren();
  const candidateMap = new Map<string, string>();
  for (const candidate of result?.invalidCandidates ?? []) {
    const key = candidate.toLocaleLowerCase('en-US');
    if (!candidateMap.has(key)) candidateMap.set(key, candidate);
  }
  const candidates = Array.from(candidateMap.values());
  invalidCount.value = String(candidates.length);
  invalidList.hidden = candidates.length === 0;
  const visible = showAllInvalid ? candidates : candidates.slice(0, 100);
  for (const candidate of visible) {
    const item = document.createElement('li');
    item.className = 'invalid-item';
    item.textContent = candidate;
    invalidList.append(item);
  }
  const hasMore = candidates.length > 100;
  invalidLimitRow.hidden = !hasMore;
  invalidLimitLabel.textContent = showAllInvalid
    ? `Showing all ${candidates.length.toLocaleString('en-US')} invalid candidates`
    : `Showing first 100 of ${candidates.length.toLocaleString('en-US')}`;
  showAllInvalidButton.textContent = showAllInvalid ? 'Show fewer' : 'Show all';
}

function getFilterOptions(): FilterOptions {
  const selectedSort = sortButtons.find((button) => button.getAttribute('aria-pressed') === 'true')
    ?.dataset.sort;
  const sort: FilterOptions['sort'] =
    selectedSort === 'az' || selectedSort === 'za' ? selectedSort : 'none';
  return {
    contains: containsFilter.value,
    domain: domainFilter.value,
    exclude: excludeFilter.value,
    sort,
    groupByDomain: groupDomainToggle.checked,
    providers: [...selectedProviders],
    refine: refineEnabled,
    hideFreeMail,
  };
}

function getFormatOptions(): FormatOptions | null {
  const separator = separatorSelect.value as Separator;
  const customSeparator = customSeparatorInput.value;
  if (separator === 'other' && customSeparator.length === 0) {
    setStatus('Enter a custom separator to update the output.', 'error');
    customSeparatorInput.setAttribute('aria-invalid', 'true');
    return null;
  }
  customSeparatorInput.removeAttribute('aria-invalid');

  const rawGroupSize = groupSizeInput.value.trim();
  let groupSize: number | null = null;
  if (rawGroupSize !== '') {
    const parsedGroupSize = Number(rawGroupSize);
    if (!Number.isInteger(parsedGroupSize) || parsedGroupSize < 2 || parsedGroupSize > 500) {
      groupSizeInput.setAttribute('aria-invalid', 'true');
      setStatus('Group size must be a whole number from 2 to 500.', 'error');
      return null;
    }
    groupSize = parsedGroupSize;
  }
  groupSizeInput.removeAttribute('aria-invalid');

  return {
    separator,
    customSeparator,
    groupSize,
    lowercase: lowercaseToggle.checked,
  };
}

function renderDomains(result: ExtractionResult): void {
  const visibleDomains = showAllDomains ? result.domains : result.domains.slice(0, 10);
  domainList.replaceChildren();

  for (const domain of visibleDomains) {
    const item = document.createElement('li');
    item.className = 'domain-row';
    const name = document.createElement('span');
    name.textContent = domain.domain;
    const count = document.createElement('span');
    count.className = 'domain-count';
    count.textContent = domain.count.toLocaleString('en-US');
    item.append(name, count);
    domainList.append(item);
  }

  const limitPresentation = getLimitPresentation(
    result.domains.length,
    10,
    'domains',
    showAllDomains,
  );
  domainLimitRow.hidden = !limitPresentation.visible;
  domainLimitLabel.textContent = limitPresentation.label;
  showAllDomainsButton.textContent = showAllDomains ? 'Show fewer' : 'Show all';
}

function renderOutput(): void {
  if (!currentResult) {
    updateQualityCounts({
      fixed: 0,
      suppressionRemoved: 0,
      roleHidden: 0,
      disposableHidden: 0,
    });
    renderInvalidCandidates(null);
    updateCompareMetrics(null);
    currentFilteredEmails = [];
    currentFormattedOutput = '';
    outputText.value = '';
    byId<HTMLSpanElement>('output-count').textContent = '0 emails';
    renderLimitRow.hidden = true;
    copyButton.disabled = true;
    selectAllButton.disabled = true;
    downloadTxtButton.disabled = true;
    downloadCsvButton.disabled = true;
    return;
  }

  let sourceForQuality = currentResult;
  let settingsForQuality = qualitySettings;
  let fixedCountOverride: number | undefined;
  let comparisonForMetrics: Comparison | null = null;
  if (mode === 'compare' && currentComparison) {
    const comparisonQuality = applyComparisonTypoFix(
      currentComparison,
      qualitySettings.fixDomainTypos,
    );
    sourceForQuality = comparisonQuality.comparison.result;
    fixedCountOverride = comparisonQuality.fixed;
    settingsForQuality = { ...qualitySettings, fixDomainTypos: false };
    comparisonForMetrics = comparisonQuality.comparison;
  }
  const quality = applyQualitySettings(sourceForQuality, settingsForQuality, fixedCountOverride);
  updateQualityCounts(quality.counts);
  renderInvalidCandidates(currentResult);
  const filterOptions = getFilterOptions();
  const filtered = filterEmails(quality.result.emails, filterOptions);
  const formatOptions = getFormatOptions();
  currentSummary = summarizeFiltered(quality.result, filtered, filterOptions);
  updateCompareMetrics(
    comparisonForMetrics
      ? {
          ...comparisonForMetrics,
          metrics: { ...comparisonForMetrics.metrics, newUnique: currentSummary.unique },
        }
      : null,
  );
  updateStats(currentSummary);
  renderDomains(currentSummary);
  if (!formatOptions) {
    currentFilteredEmails = [];
    currentFormattedOutput = '';
    outputText.value = '';
    byId<HTMLSpanElement>('output-count').textContent = countLabel(filtered.length, 'email');
    renderLimitRow.hidden = true;
    copyButton.disabled = true;
    selectAllButton.disabled = true;
    downloadTxtButton.disabled = true;
    downloadCsvButton.disabled = true;
    return;
  }

  currentFilteredEmails = filtered;
  currentFormattedOutput = formatEmails(filtered, formatOptions);
  const limitPresentation = getLimitPresentation(
    filtered.length,
    OUTPUT_RENDER_LIMIT,
    'results',
    showAllOutput,
  );
  const isLimited = limitPresentation.visible && !showAllOutput;
  const visibleEmails = isLimited ? filtered.slice(0, OUTPUT_RENDER_LIMIT) : filtered;
  outputText.value = formatEmails(visibleEmails, formatOptions);

  byId<HTMLSpanElement>('output-count').textContent = countLabel(filtered.length, 'email');
  renderLimitRow.hidden = !limitPresentation.visible;
  renderLimitLabel.textContent = limitPresentation.label;
  showAllButton.textContent = showAllOutput ? 'Show first 500' : 'Show all';

  const hasOutput = filtered.length > 0;
  copyButton.disabled = !hasOutput;
  selectAllButton.disabled = !hasOutput;
  downloadTxtButton.disabled = !hasOutput;
  downloadCsvButton.disabled = !hasOutput;

  if (filtered.length === 0) {
    setStatus(
      currentResult.unique === 0
        ? mode === 'compare'
          ? 'No new emails.'
          : 'No email addresses found. Your input is still here.'
        : 'No addresses match these filters.',
      'warning',
    );
  } else if (
    statusMessage.dataset.kind === 'error' &&
    !customSeparatorInput.getAttribute('aria-invalid') &&
    !groupSizeInput.getAttribute('aria-invalid')
  ) {
    setStatus(`${countLabel(filtered.length, 'address', 'addresses')} ready.`, 'normal');
  }
}

function resetExtractionState(): void {
  currentResult = null;
  currentComparison = null;
  currentSummary = null;
  showAllInvalid = false;
  currentFilteredEmails = [];
  currentFormattedOutput = '';
  showAllOutput = false;
  showAllDomains = false;
  updateStats(null);
  renderOutput();
  renderDomains(extractEmails(''));
  byId<HTMLSpanElement>('output-state').textContent = 'Ready';
}

function updateFromInput(): void {
  updateCharacterCount();
  if (currentResult) {
    resetExtractionState();
    setStatus('Input changed. Extract again to refresh the results.', 'normal');
  }
  if (getUtf8ByteLength(sourceText.value) > MAX_INPUT_BYTES) {
    sourceText.setAttribute('aria-invalid', 'true');
    setStatus('Input is over the 5 MiB limit. Remove some text before extracting.', 'error');
  } else {
    sourceText.removeAttribute('aria-invalid');
  }
}

function finishExtraction(result: ExtractionResult): void {
  currentResult = result;
  currentComparison = null;
  showAllInvalid = false;
  showAllOutput = false;
  showAllDomains = false;
  renderOutput();
  byId<HTMLSpanElement>('output-state').textContent = 'Complete';
  if (currentSummary && currentSummary.unique > 0 && statusMessage.dataset.kind !== 'error') {
    setStatus(
      `${countLabel(currentSummary.unique, 'unique address', 'unique addresses')} extracted.`,
      'success',
    );
  }
}

function failExtraction(message: string): void {
  resetExtractionState();
  setStatus(message, 'error');
}

function runExtraction(): void {
  const source = sourceText.value;
  if (!source.trim()) {
    failExtraction('Paste or import text before extracting.');
    sourceText.focus();
    return;
  }

  const byteLength = getUtf8ByteLength(source);
  if (byteLength > MAX_INPUT_BYTES) {
    sourceText.setAttribute('aria-invalid', 'true');
    failExtraction('Input is over the 5 MiB limit. Your source text has been preserved.');
    return;
  }

  if (activeWorker) {
    activeWorker.terminate();
    activeWorker = null;
  }

  sourceText.removeAttribute('aria-invalid');
  const options = { recognizeObfuscated: obfuscatedToggle.checked };
  let lineCount = 1;
  for (const character of source) {
    if (character === '\n') lineCount += 1;
  }
  const useWorker = shouldUseWorker(byteLength, lineCount);

  setProcessing(true);
  setStatus('Extracting addresses…', 'normal');

  if (!useWorker) {
    try {
      const result = extractEmails(source, options);
      finishExtraction(result);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Extraction failed. Please try again.';
      failExtraction(message);
    } finally {
      setProcessing(false);
    }
    return;
  }

  try {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    activeWorker = worker;
    const id = ++workerRequestId;
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (event.data.id !== id) return;
      worker.terminate();
      activeWorker = null;
      setProcessing(false);
      if (event.data.ok) finishExtraction(event.data.result);
      else failExtraction(event.data.message);
    };
    worker.onerror = () => {
      worker.terminate();
      activeWorker = null;
      setProcessing(false);
      failExtraction(
        'The background processor could not complete. Try a smaller input or a supported browser.',
      );
    };
    const request: WorkerRequest = { id, text: source, options };
    worker.postMessage(request);
  } catch {
    setProcessing(false);
    failExtraction(
      'Background processing is unavailable in this browser. Your input has been preserved.',
    );
  }
}

function requestConfirmation(
  title: string,
  message: string,
  confirmLabel: string,
  action: () => void,
): void {
  pendingConfirmation = action;
  confirmTitle.textContent = title;
  confirmCopy.textContent = message;
  acceptConfirmButton.textContent = confirmLabel;
  confirmDialog.showModal();
  cancelConfirmButton.focus();
}

function clearAllData(): void {
  sourceText.value = '';
  updateCharacterCount();
  resetExtractionState();
  containsFilter.value = '';
  domainFilter.value = '';
  excludeFilter.value = '';
  selectedProviders.clear();
  refineEnabled = false;
  hideFreeMail = false;
  qualitySettings = { ...DEFAULT_QUALITY_SETTINGS };
  suppressionText.value = '';
  showAllInvalid = false;
  syncProviderButtons();
  delete modeState[mode];
  renderOutput();
  setStatus('Input and results cleared.', 'success');
  sourceText.focus();
}

function clearCurrentQualitySettings(): void {
  qualitySettings = { ...DEFAULT_QUALITY_SETTINGS };
  suppressionText.value = '';
  showAllInvalid = false;
  syncProviderButtons();
  renderOutput();
}

function loadSample(): void {
  const replaceSample = (): void => {
    sourceText.value = SAMPLE_TEXT;
    updateCharacterCount();
    resetExtractionState();
    setStatus('Sample text loaded.', 'success');
    sourceText.focus();
  };

  if (sourceText.value.trim()) {
    requestConfirmation(
      'Replace current input?',
      'The sample will replace the text currently in the input.',
      'Replace',
      replaceSample,
    );
  } else {
    replaceSample();
  }
}

function isSupportedFile(file: File): boolean {
  const extension = file.name.split('.').at(-1)?.toLocaleLowerCase('en-US') ?? '';
  return extension === 'txt' || extension === 'csv' || extension === 'md';
}

async function importFiles(files: FileList | File[]): Promise<void> {
  const epoch = importEpoch;
  const selectedFiles = Array.from(files);
  if (selectedFiles.length === 0) return;

  const unsupported = selectedFiles.find((file) => !isSupportedFile(file));
  if (unsupported) {
    setStatus(`Unsupported file: ${unsupported.name}. Choose TXT, CSV or MD.`, 'error');
    return;
  }

  const existingBytes = getUtf8ByteLength(sourceText.value);
  const selectedBytes = selectedFiles.reduce((total, file) => total + file.size, 0);
  if (existingBytes + selectedBytes > MAX_INPUT_BYTES) {
    setStatus('The combined input would exceed 5 MiB. Existing text was not changed.', 'error');
    return;
  }

  try {
    const contents = await Promise.all(selectedFiles.map((file) => file.text()));
    if (epoch !== importEpoch || mode !== 'extract') return;
    const addition = contents.join('\n');
    const combined = sourceText.value
      ? `${sourceText.value}${sourceText.value.endsWith('\n') ? '' : '\n'}${addition}`
      : addition;

    if (getUtf8ByteLength(combined) > MAX_INPUT_BYTES) {
      setStatus('The combined input would exceed 5 MiB. Existing text was not changed.', 'error');
      return;
    }

    sourceText.value = combined;
    updateCharacterCount();
    resetExtractionState();
    setStatus(
      `${selectedFiles.length} file${selectedFiles.length === 1 ? '' : 's'} added to the input.`,
      'success',
    );
  } catch {
    if (epoch !== importEpoch || mode !== 'extract') return;
    setStatus('A file could not be read. Existing text was not changed.', 'error');
  }
}

function csvCell(value: string): string {
  const spreadsheetSafe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${spreadsheetSafe.replace(/"/g, '""')}"`;
}

let downloadToastTimer = 0;

function showToast(title: string, detail = ''): void {
  window.clearTimeout(downloadToastTimer);
  downloadToastTitle.textContent = title;
  downloadToastFile.textContent = detail;
  downloadToast.hidden = false;
  requestAnimationFrame(() => downloadToast.classList.add('is-visible'));
  downloadToastTimer = window.setTimeout(() => {
    downloadToast.classList.remove('is-visible');
    window.setTimeout(() => {
      downloadToast.hidden = true;
    }, 240);
  }, 3000);
}

async function downloadFile(content: string, filename: string, mimeType: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      await nativeExport.saveFile({ content, filename, mimeType });
      showToast('Download complete', filename);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setStatus(
        message.includes('cancelled') ? 'Download cancelled.' : 'Download could not be saved.',
        message.includes('cancelled') ? 'normal' : 'error',
      );
    }
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Download complete', filename);
}

async function copyOutput(): Promise<void> {
  if (!currentFormattedOutput) return;
  const requestedMode = mode;
  const content = currentFormattedOutput;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(content);
    } else {
      throw new Error('Clipboard API unavailable');
    }
    if (requestedMode === mode) showToast('Copied', 'Emails copied to clipboard');
  } catch {
    if (requestedMode !== mode || content !== currentFormattedOutput) return;
    const preview = outputText.value;
    outputText.value = currentFormattedOutput;
    outputText.focus();
    outputText.select();
    const copied = document.execCommand('copy');
    outputText.value = preview;
    outputText.setSelectionRange(0, 0);
    if (copied) showToast('Copied', 'Emails copied to clipboard');
    else setStatus('Copy failed. Select the output and copy it manually.', 'error');
  }
}

function updateFormatControls(): void {
  customSeparatorInput.disabled = separatorSelect.value !== 'other';
  if (separatorSelect.value !== 'other') customSeparatorInput.removeAttribute('aria-invalid');
  renderOutput();
}

function refreshVisibleOutput(): void {
  renderOutput();
  if (currentResult && currentFilteredEmails.length > 0 && statusMessage.dataset.kind !== 'error') {
    setStatus(
      `${countLabel(currentFilteredEmails.length, 'address', 'addresses')} ready.`,
      'normal',
    );
  }
}

const compare = new CompareUI({
  recognizeObfuscated: () => obfuscatedToggle.checked,
  clear: clearCurrentQualitySettings,
  invalidate: () => {
    if (mode !== 'compare') return;
    currentComparison = null;
    resetExtractionState();
    setStatus('');
  },
  complete: (comparison) => {
    if (mode !== 'compare') return;
    setStatus('');
    currentComparison = comparison;
    currentResult = comparison.result;
    showAllOutput = false;
    showAllDomains = false;
    renderOutput();
    byId<HTMLSpanElement>('output-state').textContent = 'Complete';
    if (currentSummary && currentSummary.unique > 0 && statusMessage.dataset.kind !== 'error') {
      setStatus(
        `${countLabel(currentSummary.unique, 'new address', 'new addresses')} ready.`,
        'success',
      );
    }
  },
});

const modeExtract = byId<HTMLButtonElement>('mode-extract');
const modeCompare = byId<HTMLButtonElement>('mode-compare');
const settingsDetails = byId<HTMLDetailsElement>('settings-details');
const domainDetails = byId<HTMLDetailsElement>('domain-details');

function saveMode(): void {
  const kind = statusMessage.dataset.kind;
  modeState[mode] = {
    result: currentResult,
    filters: getFilterOptions(),
    separator: separatorSelect.value,
    customSeparator: customSeparatorInput.value,
    groupSize: groupSizeInput.value,
    lowercase: lowercaseToggle.checked,
    obfuscated: obfuscatedToggle.checked,
    showAllOutput,
    showAllDomains,
    settingsOpen: settingsDetails.open,
    domainsOpen: domainDetails.open,
    comparison: currentComparison,
    quality: { ...qualitySettings },
    showAllInvalid,
    status: statusMessage.textContent ?? '',
    kind: kind === 'error' || kind === 'warning' || kind === 'success' ? kind : 'normal',
  };
}

function switchMode(next: Mode): void {
  if (next === mode) return;
  if (activeWorker) {
    activeWorker.terminate();
    activeWorker = null;
    setProcessing(false);
    setStatus('Extraction cancelled. Your input is preserved.');
  }
  importEpoch += 1;
  saveMode();
  mode = next;
  byId<HTMLDivElement>('mode-switch').dataset.mode = mode;
  modeExtract.setAttribute('aria-pressed', String(mode === 'extract'));
  modeCompare.setAttribute('aria-pressed', String(mode === 'compare'));
  inputPanel.hidden = mode === 'compare';
  const extractRow = extractButton.parentElement;
  if (extractRow) extractRow.hidden = mode === 'compare';
  compare.setVisible(mode === 'compare');

  const state = modeState[mode];
  currentResult = state?.result ?? null;
  currentComparison = state?.comparison ?? null;
  currentSummary = null;
  showAllOutput = state?.showAllOutput ?? false;
  showAllDomains = state?.showAllDomains ?? false;
  selectedProviders.clear();
  for (const provider of state?.filters.providers ?? []) selectedProviders.add(provider);
  refineEnabled = state?.filters.refine ?? false;
  hideFreeMail = state?.filters.hideFreeMail ?? false;
  qualitySettings = { ...(state?.quality ?? DEFAULT_QUALITY_SETTINGS) };
  showAllInvalid = state?.showAllInvalid ?? false;
  suppressionText.value = qualitySettings.suppressionText;
  syncProviderButtons();
  containsFilter.value = state?.filters.contains ?? '';
  domainFilter.value = state?.filters.domain ?? '';
  excludeFilter.value = state?.filters.exclude ?? '';
  groupDomainToggle.checked = state?.filters.groupByDomain ?? false;
  sortButtons.forEach((button) =>
    button.setAttribute(
      'aria-pressed',
      String(button.dataset.sort === (state?.filters.sort ?? 'none')),
    ),
  );
  separatorSelect.value = state?.separator ?? 'newline';
  customSeparatorInput.value = state?.customSeparator ?? '';
  customSeparatorInput.disabled = separatorSelect.value !== 'other';
  customSeparatorInput.removeAttribute('aria-invalid');
  groupSizeInput.value = state?.groupSize ?? '';
  groupSizeInput.removeAttribute('aria-invalid');
  lowercaseToggle.checked = state?.lowercase ?? false;
  obfuscatedToggle.checked = state?.obfuscated ?? false;
  settingsDetails.open = state?.settingsOpen ?? false;
  domainDetails.open = state?.domainsOpen ?? false;
  setStatus(state?.status ?? '', state?.kind ?? 'normal');
  if (!currentResult) {
    resetExtractionState();
  } else {
    renderOutput();
    byId<HTMLSpanElement>('output-state').textContent = 'Complete';
  }
}

modeExtract.addEventListener('click', () => switchMode('extract'));
modeCompare.addEventListener('click', () => switchMode('compare'));

sourceText.addEventListener('input', updateFromInput);
extractButton.addEventListener('click', runExtraction);
byId<HTMLButtonElement>('sample-button').addEventListener('click', loadSample);
byId<HTMLButtonElement>('clear-button').addEventListener('click', () => {
  requestConfirmation(
    'Clear all data?',
    'This clears the input and current results. Your formatting preferences will stay.',
    'Clear',
    clearAllData,
  );
});

fileInput.addEventListener('change', async () => {
  await importFiles(fileInput.files ?? []);
  fileInput.value = '';
});

inputPanel.addEventListener('dragover', (event) => {
  event.preventDefault();
  inputPanel.classList.add('is-dragging');
});
inputPanel.addEventListener('dragleave', (event) => {
  const nextTarget = event.relatedTarget;
  if (!(nextTarget instanceof Node) || !inputPanel.contains(nextTarget)) {
    inputPanel.classList.remove('is-dragging');
  }
});
inputPanel.addEventListener('drop', async (event) => {
  event.preventDefault();
  inputPanel.classList.remove('is-dragging');
  const droppedFiles = event.dataTransfer?.files;
  if (droppedFiles) await importFiles(droppedFiles);
});

copyButton.addEventListener('click', () => void copyOutput());
selectAllButton.addEventListener('click', () => {
  if (currentFilteredEmails.length > OUTPUT_RENDER_LIMIT && !showAllOutput) {
    showAllOutput = true;
    renderOutput();
  }
  outputText.focus();
  outputText.select();
});
downloadTxtButton.addEventListener('click', () => {
  if (currentFormattedOutput) {
    void downloadFile(currentFormattedOutput, downloadFilename('txt'), 'text/plain;charset=utf-8');
  }
});
downloadCsvButton.addEventListener('click', () => {
  if (currentFilteredEmails.length === 0) return;
  const csvEmails = lowercaseToggle.checked
    ? currentFilteredEmails.map((email) => email.toLocaleLowerCase('en-US'))
    : currentFilteredEmails;
  const csv = ['email', ...csvEmails.map(csvCell)].join('\r\n');
  void downloadFile(`\uFEFF${csv}`, downloadFilename('csv'), 'text/csv;charset=utf-8');
});

showAllButton.addEventListener('click', () => {
  showAllOutput = !showAllOutput;
  renderOutput();
});
showAllDomainsButton.addEventListener('click', () => {
  showAllDomains = !showAllDomains;
  if (currentSummary) renderDomains(currentSummary);
});

for (const button of presetButtons) {
  button.addEventListener('click', () => {
    const preset = button.dataset.preset as PresetId | undefined;
    if (!preset || preset === 'custom') return;
    applyPreset(preset);
  });
}
presetMenuButton.addEventListener('click', () => {
  const open = presetMenu.hidden;
  presetMenu.hidden = !open;
  presetMenuButton.setAttribute('aria-expanded', String(open));
  if (open) {
    presetMenuButtons.find((button) => button.getAttribute('aria-checked') === 'true')?.focus();
  }
});
for (const button of presetMenuButtons) {
  button.addEventListener('click', () => {
    const preset = button.dataset.presetMenu as PresetId | undefined;
    closePresetMenu();
    presetMenuButton.focus();
    if (!preset || preset === 'custom') return;
    applyPreset(preset);
  });
}
document.addEventListener('click', (event) => {
  if (presetMenu.hidden) return;
  if (
    event.target instanceof Node &&
    !presetMenu.contains(event.target) &&
    event.target !== presetMenuButton &&
    !presetMenuButton.contains(event.target)
  ) {
    closePresetMenu();
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !presetMenu.hidden) {
    closePresetMenu();
    presetMenuButton.focus();
  }
});

for (const button of providerButtons) {
  button.addEventListener('click', () => {
    const provider = button.dataset.provider;
    if (!isProviderId(provider)) return;
    if (selectedProviders.has(provider)) selectedProviders.delete(provider);
    else selectedProviders.add(provider);
    syncProviderButtons();
    refreshVisibleOutput();
  });
}
refineButton.addEventListener('click', () => {
  refineEnabled = !refineEnabled;
  syncProviderButtons();
  refreshVisibleOutput();
});
clearProvidersButton.addEventListener('click', () => {
  applyPreset('all');
  presetButtons.find((button) => button.dataset.preset === 'all')?.focus();
});

function toggleQualitySetting(
  key: keyof Pick<QualitySettings, 'fixDomainTypos' | 'hideRoleEmails' | 'hideDisposable'>,
): void {
  qualitySettings = { ...qualitySettings, [key]: !qualitySettings[key] };
  syncProviderButtons();
  refreshVisibleOutput();
}

for (const button of qualityButtons) {
  button.addEventListener('click', () => {
    const key = button.dataset.quality as keyof Pick<
      QualitySettings,
      'fixDomainTypos' | 'hideRoleEmails' | 'hideDisposable'
    >;
    if (!Object.hasOwn(qualitySwitches, key)) return;
    toggleQualitySetting(key);
  });
}

for (const [key, control] of Object.entries(qualitySwitches) as [
  keyof typeof qualitySwitches,
  HTMLInputElement,
][]) {
  control.addEventListener('change', () => {
    qualitySettings = { ...qualitySettings, [key]: control.checked };
    syncProviderButtons();
    refreshVisibleOutput();
  });
}

suppressionText.addEventListener('input', () => {
  qualitySettings = { ...qualitySettings, suppressionText: suppressionText.value };
  refreshVisibleOutput();
});

suppressionClearButton.addEventListener('click', () => {
  suppressionText.value = '';
  qualitySettings = { ...qualitySettings, suppressionText: '' };
  refreshVisibleOutput();
  suppressionText.focus();
});

suppressionImportButton.addEventListener('click', () => suppressionFileInput.click());
suppressionFileInput.addEventListener('change', async () => {
  const files = Array.from(suppressionFileInput.files ?? []);
  suppressionFileInput.value = '';
  if (files.length === 0) return;
  const unsupported = files.find((file) => !/\.(?:txt|csv|md)$/i.test(file.name));
  if (unsupported) {
    setStatus(`Unsupported file: ${unsupported.name}. Choose TXT, CSV or MD.`, 'error');
    return;
  }
  const bytes = files.reduce(
    (total, file) => total + file.size,
    getUtf8ByteLength(suppressionText.value),
  );
  if (bytes > MAX_INPUT_BYTES) {
    setStatus('The suppression list would exceed 5 MiB.', 'error');
    return;
  }
  try {
    const contents = await Promise.all(files.map((file) => file.text()));
    const addition = contents.filter(Boolean).join('\n');
    const combined = [suppressionText.value, addition].filter(Boolean).join('\n');
    if (getUtf8ByteLength(combined) > MAX_INPUT_BYTES) {
      setStatus('The suppression list would exceed 5 MiB.', 'error');
      return;
    }
    suppressionText.value = combined;
    qualitySettings = { ...qualitySettings, suppressionText: combined };
    refreshVisibleOutput();
    setStatus(
      `${files.length} suppression file${files.length === 1 ? '' : 's'} imported.`,
      'success',
    );
  } catch {
    setStatus('A suppression file could not be read.', 'error');
  }
});

showAllInvalidButton.addEventListener('click', () => {
  showAllInvalid = !showAllInvalid;
  renderInvalidCandidates(currentResult);
});

separatorSelect.addEventListener('change', updateFormatControls);
customSeparatorInput.addEventListener('input', refreshVisibleOutput);
sortButtons.forEach((button) => {
  button.addEventListener('click', () => {
    sortButtons.forEach((candidate) => {
      candidate.setAttribute('aria-pressed', String(candidate === button));
    });
    refreshVisibleOutput();
  });
});
groupSizeInput.addEventListener('input', refreshVisibleOutput);
lowercaseToggle.addEventListener('change', refreshVisibleOutput);
groupDomainToggle.addEventListener('change', refreshVisibleOutput);
containsFilter.addEventListener('input', refreshVisibleOutput);
domainFilter.addEventListener('input', refreshVisibleOutput);
excludeFilter.addEventListener('input', refreshVisibleOutput);
obfuscatedToggle.addEventListener('change', () => {
  if (mode === 'compare') {
    compare.optionChanged();
    return;
  }
  if (currentResult) setStatus('Extraction option changed. Extract again to apply it.', 'normal');
});

acceptConfirmButton.addEventListener('click', () => {
  confirmDialog.close();
  const action = pendingConfirmation;
  pendingConfirmation = null;
  action?.();
});
cancelConfirmButton.addEventListener('click', () => {
  pendingConfirmation = null;
  confirmDialog.close();
});
confirmDialog.addEventListener('cancel', () => {
  pendingConfirmation = null;
});

window.addEventListener('beforeunload', () => {
  activeWorker?.terminate();
  compare.dispose();
});

document.addEventListener('click', (event) => {
  const button = (event.target as Element | null)?.closest<HTMLButtonElement>('button');
  if (!button || button.disabled) return;
  if (['download-txt-button', 'download-csv-button', 'copy-button'].includes(button.id)) return;
  window.setTimeout(() => {
    const label =
      button.getAttribute('aria-label')?.trim() ||
      button.title.trim() ||
      button.textContent?.replace(/\s+/g, ' ').trim() ||
      'Done';
    const pressed = button.getAttribute('aria-pressed');
    const checked = button.getAttribute('aria-checked');
    if (button.id === 'mode-extract' || button.id === 'mode-compare') {
      showToast(`${label} mode`, 'Ready');
    } else if (button.id === 'extract-button') {
      showToast('Extracting emails', 'Please wait');
    } else if (button.id === 'compare-button') {
      showToast('Finding new emails', 'Please wait');
    } else if (button.id === 'select-all-button') {
      showToast('Selected', 'All shown emails selected');
    } else if (button.dataset.preset || button.dataset.presetMenu) {
      showToast(`${label.replace(/\s*✓$/, '')} preset`, 'Applied');
    } else if (pressed !== null) {
      showToast(label, pressed === 'true' ? 'On' : 'Off');
    } else if (checked !== null) {
      showToast(label, checked === 'true' ? 'Selected' : 'Not selected');
    } else if (/import/i.test(label)) {
      showToast('Choose files', label);
    } else if (/clear/i.test(label)) {
      showToast(label, 'Done');
    } else {
      showToast(label, 'Done');
    }
  }, 0);
});

syncProviderButtons();
updateCharacterCount();
updateStats(null);
renderOutput();
setStatus('');
