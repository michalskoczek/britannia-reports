import { computed, Signal, signal, WritableSignal } from '@angular/core';
import { ImportedCambridgeStudent } from '../../model/cambridge-import.interface';

/**
 * One uploaded Cambridge group (S-15): the students read from the file and which of them the form
 * shows. Created per upload and owned by `CambridgeReportComponent`; nothing here is stored.
 *
 * Phase 2 of `cambridge-csv-import` needs only the selected student and whether it is skipped, to
 * hide "Generuj PDF"; the review status, search, filters and shared settings follow in phase 3.
 */
export class CambridgeGroup {
  /** The index, in `students`, of the student the form shows. */
  public readonly selectedIndex: WritableSignal<number> = signal(0);

  /** The indexes of the skipped students. */
  public readonly skipped: WritableSignal<ReadonlySet<number>> = signal<ReadonlySet<number>>(new Set());

  /** Whether the student the form shows is skipped: such a student has no PDF. */
  public readonly selectedSkipped: Signal<boolean> = computed(() => this.skipped().has(this.selectedIndex()));

  constructor(
    public readonly fileName: string,
    public readonly students: readonly ImportedCambridgeStudent[]
  ) {}
}
