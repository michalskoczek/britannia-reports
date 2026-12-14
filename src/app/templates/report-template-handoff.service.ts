import { computed, Service, Signal, signal, WritableSignal } from '@angular/core';
import { TemplateKind } from '../model/report-template.interface';

/** A template waiting to be applied, and the report it belongs to. */
interface PendingTemplate {
  templateId: string;
  kind: TemplateKind;
}

/**
 * Carries one template id from the Templates page's "Use in a new report" to the template panel of
 * the report of the template's kind.
 *
 * The same shape as `ReportStudentHandoffService`, and in memory for the same reason: a reload does
 * not repeat the hand-off, and the id never reaches the address bar or the history. The page writes
 * it and navigates to the shell; the shell opens the tab of the waiting kind; the panel of that kind
 * takes it once, after its list has loaded. Leaving the shell drops whatever is still waiting.
 */
@Service()
export class ReportTemplateHandoffService {
  private readonly pending: WritableSignal<PendingTemplate | null> = signal<PendingTemplate | null>(null);

  /** The id waiting to be applied, or `null`. */
  public readonly templateId: Signal<string | null> = computed(() => this.pending()?.templateId ?? null);

  /** The report kind of the waiting template, or `null`. The shell opens that report. */
  public readonly kind: Signal<TemplateKind | null> = computed(() => this.pending()?.kind ?? null);

  public request(templateId: string, kind: TemplateKind): void {
    this.pending.set({ templateId, kind });
  }

  /** Returns the waiting id and forgets it, so it is used at most once. */
  public take(): string | null {
    const templateId: string | null = this.templateId();

    this.pending.set(null);

    return templateId;
  }

  public clear(): void {
    this.pending.set(null);
  }
}
