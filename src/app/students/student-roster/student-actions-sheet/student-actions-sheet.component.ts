import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { classLabelKey } from '../../../helper/students/filter-students';
import { studentInitials } from '../../../helper/students/student-initials';
import { Student } from '../../../model/student.interface';

export type StudentAction = 'report' | 'edit' | 'delete';

/** The row actions below 1024 px. Closes with the chosen action; the roster carries it out. */
@Component({
  selector: 'app-student-actions-sheet',
  imports: [MatIcon, TranslatePipe],
  templateUrl: './student-actions-sheet.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './student-actions-sheet.component.scss',
})
export class StudentActionsSheetComponent {
  protected readonly student: Student = inject<Student>(MAT_BOTTOM_SHEET_DATA);
  protected readonly initials: string = studentInitials(this.student.identity.studentName);
  protected readonly classKey: string = classLabelKey(this.student.identity.class ?? '');

  private readonly sheetRef: MatBottomSheetRef<StudentActionsSheetComponent, StudentAction> =
    inject<MatBottomSheetRef<StudentActionsSheetComponent, StudentAction>>(MatBottomSheetRef);

  protected choose(action: StudentAction): void {
    this.sheetRef.dismiss(action);
  }
}
