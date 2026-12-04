import { Injectable, Signal, signal, WritableSignal } from '@angular/core';

/**
 * Carries one student id from the roster's "Write a report" to the semester
 * report's picker.
 *
 * In memory on purpose: a reload does not repeat the hand-off, and the id never
 * reaches the address bar or the history. The roster writes it and navigates to
 * the shell; the shell opens the semester tab while an id waits; the picker takes
 * it once. Leaving the shell drops whatever is still waiting.
 */
@Injectable({ providedIn: 'root' })
export class ReportStudentHandoffService {
  private readonly pending: WritableSignal<string | null> = signal<string | null>(null);

  /** The id waiting to be picked, or `null`. */
  public readonly studentId: Signal<string | null> = this.pending.asReadonly();

  public request(studentId: string): void {
    this.pending.set(studentId);
  }

  /** Returns the waiting id and forgets it, so it is used at most once. */
  public take(): string | null {
    const studentId: string | null = this.pending();

    this.pending.set(null);

    return studentId;
  }

  public clear(): void {
    this.pending.set(null);
  }
}
