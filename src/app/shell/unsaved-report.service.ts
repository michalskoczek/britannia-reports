import { inject, Injectable } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ConfirmDialogComponent, ConfirmDialogData } from '../templates/confirm-dialog/confirm-dialog.component';

/** Reads the form of the report that is on screen right now. */
export type ReportFormSource = () => AbstractControl | null;

/** Translation keys of the leave prompt, so each surface can word it for what is lost. */
export interface UnsavedCopy {
  titleKey: string;
  messageKey: string;
  stayKey: string;
  leaveKey: string;
}

/** The wording, or where to read it each time the prompt opens: an open Cambridge group has its own. */
export type UnsavedCopySource = UnsavedCopy | (() => UnsavedCopy);

/** The report's wording, used unless the registering surface brings its own. */
export const UNSAVED_REPORT_COPY: UnsavedCopy = {
  titleKey: 'unsavedReport.title',
  messageKey: 'unsavedReport.message',
  stayKey: 'unsavedReport.stay',
  leaveKey: 'unsavedReport.leave',
};

/**
 * Knows whether the report on screen has typed data, and asks before it is lost.
 * The templates page registers its editor here too, with its own wording: there
 * `dirty` means the editor differs from the saved template.
 *
 * "Unsaved" means `form.dirty`: the teacher typed or chose something. A student
 * or a template inserted by one click does not count, because it is written with
 * `patchValue` and one click brings it back.
 */
@Injectable({ providedIn: 'root' })
export class UnsavedReportService {
  private readonly dialog: MatDialog = inject(MatDialog);

  private formSource: ReportFormSource = () => null;
  private copy: UnsavedCopySource = UNSAVED_REPORT_COPY;

  /**
   * A function, not a form: the shell swaps the report without registering again. The wording may be
   * a function too, read when the prompt opens, so the report on screen can bring its own.
   */
  public register(formSource: ReportFormSource, copy: UnsavedCopySource = UNSAVED_REPORT_COPY): void {
    this.formSource = formSource;
    this.copy = copy;
  }

  public clear(): void {
    this.formSource = () => null;
    this.copy = UNSAVED_REPORT_COPY;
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

    const copy: UnsavedCopy = typeof this.copy === 'function' ? this.copy() : this.copy;
    const dialogRef: MatDialogRef<ConfirmDialogComponent, boolean> = this.dialog.open<
      ConfirmDialogComponent,
      ConfirmDialogData,
      boolean
    >(ConfirmDialogComponent, {
      data: {
        titleKey: copy.titleKey,
        messageKey: copy.messageKey,
        confirmKey: copy.leaveKey,
        cancelKey: copy.stayKey,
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
