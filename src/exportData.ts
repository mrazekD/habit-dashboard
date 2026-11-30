import type { ExportFile } from './domain/types';

export function exportFileName(now: Date): string {
  return `zvyky-export-${now.toISOString().slice(0, 10)}.json`;
}

/** Stáhne export jako soubor JSON (řádek po řádku čitelný, aby šel otevřít v editoru). */
export function downloadExport(file: ExportFile, now = new Date()): void {
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFileName(now);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
