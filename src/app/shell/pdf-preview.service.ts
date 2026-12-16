import { computed, Service, Signal, signal, WritableSignal } from '@angular/core';

/**
 * Hands the active report's PDF definition to the shell, which shows the live preview, without the
 * shell knowing report types.
 *
 * A report registers a signal of its `pdfmake` definition on init and clears it on destroy. A report
 * that registers nothing gets no preview: no column from 1024 px, no "Podgląd PDF" icon below. The
 * definition is `null` when the report has nothing to show yet. Last registration wins.
 */
@Service()
export class PdfPreviewService {
  private readonly source: WritableSignal<Signal<unknown | null> | null> = signal<Signal<unknown | null> | null>(null);

  /** The registered report's current definition, or `null`. */
  public readonly definition: Signal<unknown | null> = computed(() => this.source()?.() ?? null);

  /** Whether the report on screen offers a preview at all. */
  public readonly available: Signal<boolean> = computed(() => this.source() !== null);

  public register(source: Signal<unknown | null>): void {
    this.source.set(source);
  }

  public clear(): void {
    this.source.set(null);
  }
}
