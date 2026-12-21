import { Service } from '@angular/core';

/** Whether the teacher left the report-type panel expanded (from 1024 px). */
export const REPORT_NAV_EXPANDED = 'britannia.reportNav.expanded';

/** Whether the teacher left the PDF preview column collapsed to its rail (from 1024 px). */
export const PDF_PREVIEW_COLLAPSED = 'britannia.pdfPreview.collapsed';

export type UiStateKey = typeof REPORT_NAV_EXPANDED | typeof PDF_PREVIEW_COLLAPSED;

/**
 * The only place that touches `localStorage`: how the teacher left the app's panels, one value per
 * browser, never student data. Never throws: storage that is missing, full or blocked (a private
 * window, a policy) reads as the fallback and drops writes.
 */
@Service()
export class UiStateService {
  public readFlag(key: UiStateKey, fallback: boolean): boolean {
    try {
      const stored: string | null = globalThis.localStorage.getItem(key);

      return stored === 'true' ? true : stored === 'false' ? false : fallback;
    } catch {
      return fallback;
    }
  }

  public writeFlag(key: UiStateKey, value: boolean): void {
    try {
      globalThis.localStorage.setItem(key, String(value));
    } catch {
      // Nothing to keep it in: the panel still works for this visit.
    }
  }
}
