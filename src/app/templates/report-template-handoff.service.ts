import { Service, Signal, signal, WritableSignal } from '@angular/core';

/**
 * Carries one template id from the Templates page's "Use in a new report" to the semester report's
 * template panel.
 *
 * The same shape as `ReportStudentHandoffService`, and in memory for the same reason: a reload does
 * not repeat the hand-off, and the id never reaches the address bar or the history. The page writes
 * it and navigates to the shell; the shell opens the semester tab while an id waits; the panel takes
 * it once, after its list has loaded. Leaving the shell drops whatever is still waiting.
 */
@Service()
export class ReportTemplateHandoffService {
  private readonly pending: WritableSignal<string | null> = signal<string | null>(null);

  /** The id waiting to be applied, or `null`. */
  public readonly templateId: Signal<string | null> = this.pending.asReadonly();

  public request(templateId: string): void {
    this.pending.set(templateId);
  }

  /** Returns the waiting id and forgets it, so it is used at most once. */
  public take(): string | null {
    const templateId: string | null = this.pending();

    this.pending.set(null);

    return templateId;
  }

  public clear(): void {
    this.pending.set(null);
  }
}
