import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { GradeScaleComponent } from './grade-scale.component';

/**
 * Opens the grade scale in a dialog: from the collapsed side panel, and from the
 * type bar below 1024 px. The expanded panel shows the scale itself and needs no opener.
 */
@Injectable({ providedIn: 'root' })
export class GradeScaleOpener {
  private readonly dialog: MatDialog = inject(MatDialog);

  public open(): void {
    this.dialog.open(GradeScaleComponent, {
      width: '340px',
      maxWidth: 'calc(100vw - 32px)',
      ariaLabelledBy: 'grade-scale-title',
    });
  }
}
