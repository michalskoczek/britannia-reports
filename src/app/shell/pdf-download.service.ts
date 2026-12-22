import { computed, Service, Signal, signal, WritableSignal } from '@angular/core';

/** The active report's own "Generuj PDF", as the row with the report's name shows it on a phone. */
export interface PdfDownload {
  /** Required fields are missing: a tap says which ones instead of downloading. */
  disabled: boolean;
  /** "Uzupełnij: …", already translated; empty while nothing is missing. */
  missingMessage: string;
  download: () => void;
}

/**
 * Hands the active report's download to the shell, which shows it as a round button in the row with the
 * report's name below 640 px, without the shell knowing report types. From 640 px each report draws its
 * own button and nothing shows this.
 *
 * Apart from `PdfPreviewService` on purpose: an open Cambridge group has no preview but keeps the
 * download of the student on screen. The same ownership rules: a report registers on init and clears on
 * destroy, and the last registration wins. `null` means there is nothing to download, so no button.
 */
@Service()
export class PdfDownloadService {
  private readonly source: WritableSignal<Signal<PdfDownload | null> | null> =
    signal<Signal<PdfDownload | null> | null>(null);

  /** What the report on screen offers now, or `null`. */
  public readonly current: Signal<PdfDownload | null> = computed(() => this.source()?.() ?? null);

  public register(source: Signal<PdfDownload | null>): void {
    this.source.set(source);
  }

  /**
   * Removes a registration. With `source`, only when it is still the registered one, so a report that
   * is destroyed after the next one registered does not take that one's download away. Without it,
   * clears whatever is registered (the shell, on its own destroy).
   */
  public clear(source?: Signal<PdfDownload | null>): void {
    if (source === undefined || this.source() === source) {
      this.source.set(null);
    }
  }
}
