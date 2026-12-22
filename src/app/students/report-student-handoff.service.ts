import { computed, Injectable, Signal, signal, WritableSignal } from '@angular/core';

/** A student waiting to be picked, and the report (a `Tab.id`) the teacher chose for them. */
interface PendingStudent {
  studentId: string;
  reportId: string;
}

/**
 * Carries one student id from the roster's "Write a report" to the picker of the
 * report the teacher chose there.
 *
 * In memory on purpose: a reload does not repeat the hand-off, and the id never
 * reaches the address bar or the history. The roster writes it and navigates to
 * the shell; the shell opens the chosen report while an id waits; the picker takes
 * it once. Leaving the shell drops whatever is still waiting.
 */
@Injectable({ providedIn: 'root' })
export class ReportStudentHandoffService {
  private readonly pending: WritableSignal<PendingStudent | null> = signal<PendingStudent | null>(null);

  /** The id waiting to be picked, or `null`. */
  public readonly studentId: Signal<string | null> = computed(() => this.pending()?.studentId ?? null);

  /** The report chosen for the waiting student, or `null`. The shell opens it. */
  public readonly reportId: Signal<string | null> = computed(() => this.pending()?.reportId ?? null);

  public request(studentId: string, reportId: string): void {
    this.pending.set({ studentId, reportId });
  }

  /** Returns the waiting id and forgets it, so it is used at most once. */
  public take(): string | null {
    const studentId: string | null = this.studentId();

    this.pending.set(null);

    return studentId;
  }

  public clear(): void {
    this.pending.set(null);
  }
}
