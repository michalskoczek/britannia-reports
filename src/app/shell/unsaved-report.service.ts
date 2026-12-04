import { inject, Injectable } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ConfirmDialogComponent, ConfirmDialogData } from '../templates/confirm-dialog/confirm-dialog.component';

/** Reads the form of the report that is on screen right now. */
export type ReportFormSource = () => AbstractControl | null;

/**
 * Knows whether the report on screen has typed data, and asks before it is lost.
 *
 * "Unsaved" means `form.dirty`: the teacher typed or chose something. A student
 * or a template inserted by one click does not count, because it is written with
 * `patchValue` and one click brings it back.
 */
@Injectable({ providedIn: 'root' })
export class UnsavedReportService {
  private readonly dialog: MatDialog = inject(MatDialog);

  private formSource: ReportFormSource = () => null;

  /** A function, not a form: the shell swaps the report without registering again. */
  public register(formSource: ReportFormSource): void {
    this.formSource = formSource;
  }

  public clear(): void {
    this.formSource = () => null;
  }

  /**
   * `true` when the report may be dropped. It only answers: the report stays
   * unsaved until the caller's leave has really happened, so a navigation that
   * is superseded or a sign-out that fails still asks next time.
   */
  public async confirmLeave(): Promise<boolean> {
    const form: AbstractControl | null = this.formSource();

    if (!form?.dirty) {
      return true;
    }

    const dialogRef: MatDialogRef<ConfirmDialogComponent, boolean> = this.dialog.open<
      ConfirmDialogComponent,
      ConfirmDialogData,
      boolean
    >(ConfirmDialogComponent, {
      data: {
        titleKey: 'unsavedReport.title',
        messageKey: 'unsavedReport.message',
        confirmKey: 'unsavedReport.leave',
        cancelKey: 'unsavedReport.stay',
        confirmVariant: 'danger',
      },
      width: '480px',
    });

    // Escape, a backdrop click and the browser Back button all close with `undefined`.
    return (await firstValueFrom(dialogRef.afterClosed())) === true;
  }

  /**
   * Marks the report as given up, after a leave that has really happened but
   * keeps the report on screen for a moment, so the guard on the way out does
   * not ask a second time. Sign-out is the one caller.
   */
  public release(): void {
    this.formSource()?.markAsPristine();
  }
}
