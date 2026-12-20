import { icon } from './icons.ts';
import {
  MAX_COMPARE_FILES,
  validateCompareInput,
  type CompareFile,
  type CompareMetrics,
  type CompareOutcome,
  type CompareRequest,
  type CompareResponse,
  type Comparison,
} from './compare.ts';

interface FileTile extends CompareFile {
  count: number | null;
}

interface CompareHooks {
  recognizeObfuscated: () => boolean;
  clear: () => void;
  invalidate: () => void;
  complete: (comparison: Comparison) => void;
}

const element = <T extends HTMLElement>(id: string): T => {
  const found = document.getElementById(id);
  if (!found) throw new Error('Missing comparison control.');
  return found as T;
};

const formatNumber = (value: number): string => value.toLocaleString('en-US');

export class CompareUI {
  private files: FileTile[] = [];
  private nextFileId = 0;
  private requestId = 0;
  private worker: Worker | null = null;
  private busy = false;
  private pasteIsNew = true;
  private hadPaste = false;
  private readonly panel = element<HTMLElement>('compare-panel');
  private readonly list = element<HTMLDivElement>('compare-files');
  private readonly track = element<HTMLDivElement>('compare-track');
  private readonly input = element<HTMLInputElement>('compare-file-input');
  private readonly importButton = element<HTMLButtonElement>('compare-import');
  private readonly paste = element<HTMLTextAreaElement>('compare-paste');
  private readonly pasteRole = element<HTMLButtonElement>('compare-paste-role');
  private readonly findButton = element<HTMLButtonElement>('compare-button');
  private readonly stats = element<HTMLDivElement>('compare-stats');
  private readonly status = element<HTMLParagraphElement>('compare-status');
  private readonly fileCount = element<HTMLSpanElement>('compare-file-count');

  constructor(private readonly hooks: CompareHooks) {
    element('compare-import-icon').innerHTML = icon('upload', 16);
    this.importButton.addEventListener('click', () => this.input.click());
    this.input.addEventListener('change', () => {
      const files = Array.from(this.input.files ?? []);
      this.input.value = '';
      this.import(files);
    });
    this.panel.addEventListener('dragover', (event) => event.preventDefault());
    this.panel.addEventListener('drop', (event) => {
      event.preventDefault();
      this.import(Array.from(event.dataTransfer?.files ?? []));
    });
    this.paste.addEventListener('input', () => {
      const hasPaste = Boolean(this.paste.value.trim());
      if (!hasPaste && this.hadPaste) this.pasteIsNew = true;
      this.hadPaste = hasPaste;
      this.invalidate();
      this.renderPasteRole();
      this.updateReady();
    });
    this.pasteRole.addEventListener('click', () => {
      this.pasteIsNew = !this.pasteIsNew;
      this.invalidate();
      this.renderPasteRole();
      this.updateReady();
    });
    this.findButton.addEventListener('click', () => this.compare());
    element<HTMLButtonElement>('compare-clear').addEventListener('click', () => {
      this.files = [];
      this.paste.value = '';
      this.pasteIsNew = true;
      this.hadPaste = false;
      this.invalidate();
      this.hooks.clear();
      this.renderTiles();
      this.renderPasteRole();
      this.updateReady();
    });
    this.renderPasteRole();
    this.updateReady();
  }

  setVisible(visible: boolean): void {
    this.panel.hidden = !visible;
    if (!visible && this.busy) {
      this.stopWorker();
      this.setStatus('Processing cancelled. Your sources are preserved.');
    }
    this.updateReady(false);
  }

  dispose(): void {
    this.stopWorker();
  }

  optionChanged(): void {
    this.files.forEach((entry) => {
      entry.count = null;
    });
    this.invalidate(true);
    this.renderTiles();
    this.updateReady();
  }

  showMetrics(metrics: CompareMetrics | null): void {
    this.stats.hidden = metrics === null;
    if (!metrics) return;
    element<HTMLOutputElement>('compare-found').value = formatNumber(metrics.found);
    element<HTMLOutputElement>('compare-duplicates').value = formatNumber(metrics.duplicates);
    element<HTMLOutputElement>('compare-old').value = formatNumber(metrics.alreadyOld);
    element<HTMLOutputElement>('compare-unique').value = formatNumber(metrics.newUnique);
  }

  private stopWorker(): void {
    this.worker?.terminate();
    this.worker = null;
    this.requestId += 1;
    this.setBusy(false);
  }

  private invalidate(discardCache = false): void {
    if (this.busy || discardCache) this.stopWorker();
    this.showMetrics(null);
    this.hooks.invalidate();
  }

  private setStatus(message: string, error = false): void {
    this.status.textContent = message;
    this.status.dataset.kind = error ? 'error' : 'normal';
    this.status.setAttribute('role', error ? 'alert' : 'status');
  }

  private hasNew(): boolean {
    return (
      this.files.some((entry) => entry.isNew) ||
      (this.pasteIsNew && Boolean(this.paste.value.trim()))
    );
  }

  private updateReady(report = true): void {
    let message = '';
    let invalid = false;
    try {
      validateCompareInput(this.files, this.paste.value);
      this.paste.removeAttribute('aria-invalid');
      if (!this.hasNew() && (this.files.length || this.paste.value.trim()))
        message = 'Select a NEW source.';
    } catch (error) {
      invalid = true;
      this.paste.setAttribute('aria-invalid', 'true');
      message = error instanceof Error ? error.message : 'Check your sources.';
    }
    this.findButton.disabled = this.busy || invalid || !this.hasNew();
    this.importButton.disabled = this.busy || this.files.length >= MAX_COMPARE_FILES;
    if (report && !this.busy) this.setStatus(message, invalid);
  }

  private setBusy(busy: boolean): void {
    this.busy = busy;
    this.findButton.setAttribute('aria-busy', String(busy));
    this.findButton.textContent = busy ? 'Processing…' : 'Find new emails';
    this.updateReady(false);
  }

  private renderPasteRole(): void {
    this.pasteRole.setAttribute('aria-pressed', String(this.pasteIsNew));
    this.pasteRole.setAttribute('aria-label', `Pasted text is ${this.pasteIsNew ? 'NEW' : 'OLD'}`);
    const badge = this.pasteRole.firstElementChild;
    if (badge) badge.textContent = this.pasteIsNew ? 'NEW' : 'OLD';
  }

  private renderTiles(focusId?: number): void {
    this.fileCount.textContent = `${this.files.length} ${this.files.length === 1 ? 'file' : 'files'}`;
    const offset = this.list.scrollLeft;
    this.list.replaceChildren();
    this.track.hidden = this.files.length === 0;
    const nameCounts = new Map<string, number>();
    for (const entry of this.files) {
      nameCounts.set(entry.file.name, (nameCounts.get(entry.file.name) ?? 0) + 1);
    }
    const seenNames = new Map<string, number>();
    let focusTarget: HTMLButtonElement | null = null;
    for (const entry of this.files) {
      const index = (seenNames.get(entry.file.name) ?? 0) + 1;
      seenNames.set(entry.file.name, index);
      const name =
        (nameCounts.get(entry.file.name) ?? 0) > 1
          ? `${entry.file.name} (${index})`
          : entry.file.name;
      const tile = document.createElement('div');
      tile.className = 'compare-tile';
      const role = document.createElement('button');
      role.type = 'button';
      role.className = 'compare-file-role';
      role.title = name;
      role.setAttribute('aria-label', `${name}, ${entry.isNew ? 'NEW' : 'OLD'}`);
      role.setAttribute('aria-pressed', String(entry.isNew));
      role.dataset.fileId = String(entry.id);
      const badge = document.createElement('span');
      badge.className = 'compare-role-badge';
      badge.textContent = entry.isNew ? 'NEW' : 'OLD';
      const filename = document.createElement('span');
      filename.className = 'compare-name';
      filename.textContent = name;
      const count = document.createElement('span');
      count.className = 'compare-file-count';
      count.textContent =
        entry.count === null
          ? ''
          : `${formatNumber(entry.count)} ${entry.count === 1 ? 'email' : 'emails'}`;
      role.append(badge, filename, count);
      role.addEventListener('click', () => {
        entry.isNew = !entry.isNew;
        this.invalidate();
        this.renderTiles(entry.id);
        this.updateReady();
      });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'compare-remove';
      remove.title = `Remove ${name}`;
      remove.setAttribute('aria-label', remove.title);
      // This icon is a static literal; filenames are assigned only through textContent.
      remove.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
      remove.addEventListener('click', () => {
        const position = this.files.indexOf(entry);
        this.files = this.files.filter((candidate) => candidate.id !== entry.id);
        this.invalidate(true);
        const next = this.files[Math.min(position, this.files.length - 1)];
        this.renderTiles(next?.id);
        this.updateReady();
        if (!next) this.importButton.focus();
      });
      tile.append(role, remove);
      this.list.append(tile);
      if (entry.id === focusId) focusTarget = role;
    }
    this.list.scrollLeft = offset;
    focusTarget?.focus({ preventScroll: true });
  }

  private request(
    action: CompareRequest['action'],
    files: FileTile[],
    onSuccess: (outcome: CompareOutcome) => void,
  ): void {
    try {
      validateCompareInput(files, this.paste.value);
    } catch (error) {
      this.setStatus(error instanceof Error ? error.message : 'Check your sources.', true);
      return;
    }
    this.invalidate();
    this.setBusy(true);
    this.setStatus(action === 'inspect' ? 'Reading files…' : 'Comparing emails…');
    try {
      const worker =
        this.worker ??
        new Worker(new URL('./compare-worker.ts', import.meta.url), { type: 'module' });
      this.worker = worker;
      const id = ++this.requestId;
      worker.onmessage = (event: MessageEvent<CompareResponse>) => {
        if (this.worker !== worker || event.data.id !== id || id !== this.requestId) return;
        this.setBusy(false);
        if (event.data.ok) onSuccess(event.data.outcome);
        else {
          this.stopWorker();
          this.setStatus(event.data.message, true);
        }
      };
      worker.onerror = () => {
        if (this.worker !== worker || id !== this.requestId) return;
        this.stopWorker();
        this.setStatus('Background processing failed. Your sources are preserved.', true);
      };
      const request: CompareRequest = {
        id,
        files: files.map(({ id: fileId, file, isNew }) => ({ id: fileId, file, isNew })),
        paste: this.paste.value,
        pasteIsNew: this.pasteIsNew,
        recognizeObfuscated: this.hooks.recognizeObfuscated(),
        action,
      };
      worker.postMessage(request);
    } catch {
      this.stopWorker();
      this.setStatus('Background processing is unavailable. Your sources are preserved.', true);
    }
  }

  private applyFiles(files: FileTile[], outcome: CompareOutcome): void {
    const counts = new Map(outcome.files.map((entry) => [entry.id, entry.count]));
    this.files = files.filter((entry) => counts.has(entry.id));
    for (const entry of this.files) entry.count = counts.get(entry.id) ?? null;
    this.renderTiles();
    this.updateReady();
  }

  private import(files: File[]): void {
    if (!files.length || this.busy) return;
    const proposed = [
      ...this.files,
      ...files.map(
        (file): FileTile => ({
          id: ++this.nextFileId,
          file,
          isNew: false,
          count: null,
        }),
      ),
    ];
    this.request('inspect', proposed, (outcome) => {
      this.applyFiles(proposed, outcome);
      if (outcome.skipped) {
        this.setStatus(
          `${outcome.skipped} duplicate file${outcome.skipped === 1 ? '' : 's'} skipped.${this.hasNew() ? '' : ' Select a NEW source.'}`,
        );
      }
    });
  }

  private compare(): void {
    if (!this.hasNew() || this.busy) return;
    this.request('compare', this.files, (outcome) => {
      this.applyFiles(this.files, outcome);
      const comparison = outcome.comparison;
      if (!comparison) return;
      this.showMetrics(comparison.metrics);
      this.hooks.complete(comparison);
      const { invalidNew, invalidOld } = comparison.metrics;
      const warnings: string[] = [];
      if (invalidNew) warnings.push(`${formatNumber(invalidNew)} invalid in NEW`);
      if (invalidOld) warnings.push(`${formatNumber(invalidOld)} invalid in OLD`);
      this.setStatus(warnings.join(' · '));
    });
  }
}
