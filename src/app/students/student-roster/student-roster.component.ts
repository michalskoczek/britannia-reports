import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  OnInit,
  Signal,
  signal,
  viewChild,
  WritableSignal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatIconButton } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuContent, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { classCounts, ClassCount, classLabelKey, filterStudents } from '../../helper/students/filter-students';
import { studentInitials } from '../../helper/students/student-initials';
import { Student, StudentIdentity } from '../../model/student.interface';
import { Tab } from '../../model/tab.interface';
import { ButtonComponent } from '../../shared/components/button/button.component';
import {
  ReportTypeSheetComponent,
  ReportTypeSheetData,
} from '../../shared/components/UI/report-nav/report-type-sheet/report-type-sheet.component';
import { LayoutService } from '../../shared/services/layout.service';
import { TabData } from '../../shared/static-data/tab-data';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../templates/confirm-dialog/confirm-dialog.component';
import { ReportStudentHandoffService } from '../report-student-handoff.service';
import { FAILURE_KEYS, FORM_FAILURES } from '../student-failure-keys';
import {
  createStudentForm,
  readStudentForm,
  resetStudentForm,
  StudentFormControls,
} from '../student-form/student-form.component';
import { StudentsFailure, StudentsResult, StudentsService } from '../students.service';
import { StudentAction, StudentActionsSheetComponent } from './student-actions-sheet/student-actions-sheet.component';
import { StudentFiltersComponent } from './student-filters/student-filters.component';
import { StudentPanelComponent } from './student-panel/student-panel.component';

/** Long enough to read one sentence, short enough not to sit on the list. */
const SNACKBAR_DURATION_MS = 4000;

/**
 * The teacher-facing student roster (FR-005…FR-008), mounted at `/students`.
 *
 * One form does double duty: `editingId` is `null` while it adds and holds a
 * student id while it edits. A second edit form would mean two copies of the same
 * four controls and two places to keep the validation messages in agreement. The
 * form lives in `StudentPanelComponent` and is on screen only while `formOpen`.
 *
 * A plain list rather than a `mat-table`: the same rows are aligned columns from
 * 1024 px and compact two-line entries below, which is CSS on one DOM.
 */
@Component({
  selector: 'app-student-roster',
  templateUrl: './student-roster.component.html',
  styleUrl: './student-roster.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MatIcon,
    MatIconButton,
    MatMenu,
    MatMenuContent,
    MatMenuItem,
    MatMenuTrigger,
    MatTooltip,
    TranslatePipe,
    ButtonComponent,
    StudentFiltersComponent,
    StudentPanelComponent,
  ],
})
export class StudentRosterComponent implements OnInit {
  private readonly studentsService: StudentsService = inject(StudentsService);
  private readonly dialog: MatDialog = inject(MatDialog);
  private readonly bottomSheet: MatBottomSheet = inject(MatBottomSheet);
  private readonly snackBar: MatSnackBar = inject(MatSnackBar);
  private readonly translate: TranslateService = inject(TranslateService);
  private readonly injector: Injector = inject(Injector);
  private readonly router: Router = inject(Router);
  private readonly handoff: ReportStudentHandoffService = inject(ReportStudentHandoffService);

  protected readonly isDesktop: Signal<boolean> = inject(LayoutService).isDesktop;

  /** The reports "Write a report" offers: the same registry, names and order as the report nav. */
  protected readonly reports: readonly Tab[] = TabData.tabs;

  /** Owned here, rendered by the panel. Add/edit mode and every service call stay here. */
  protected readonly form: FormGroup<StudentFormControls> = createStudentForm();

  protected readonly students: Signal<readonly Student[]> = this.studentsService.students;

  protected readonly search: WritableSignal<string> = signal('');

  protected readonly classes: Signal<readonly ClassCount[]> = computed(() => classCounts(this.students()));

  /** The chosen class chip; `null` is "all", and so is a class nobody is in any more. */
  protected readonly studentClass: WritableSignal<string | null> = linkedSignal<readonly ClassCount[], string | null>({
    source: this.classes,
    computation: (classes: readonly ClassCount[], previous): string | null =>
      classes.find(({ value }: ClassCount) => value === previous?.value)?.value ?? null,
  });

  protected readonly visibleStudents: Signal<readonly Student[]> = computed(() =>
    filterStudents(this.students(), this.search(), this.studentClass())
  );

  protected readonly loading: WritableSignal<boolean> = signal(false);
  protected readonly saving: WritableSignal<boolean> = signal(false);

  protected readonly formOpen: WritableSignal<boolean> = signal(false);

  /**
   * `null` while the form adds a student; the id of the student being edited
   * otherwise. The form's title, its submit label and the highlighted row all
   * read off this one signal.
   */
  protected readonly editingId: WritableSignal<string | null> = signal<string | null>(null);

  /** The student a delete is in flight for, so its row can say so. */
  protected readonly deletingId: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * Any write in flight, anywhere on the surface.
   *
   * The form and the rows guard on each other rather than only on their own
   * write. Pressing Edit during a save used to patch the form and then have it
   * wiped by that save's `closeForm()`, with nothing on screen to say why;
   * Delete stayed live in the same window. One signal, so the two can't drift
   * apart again.
   *
   * The disable stays list-wide rather than per-row on purpose: `deletingId`
   * holds one id, and the confirm dialog closes before the delete resolves — so
   * a second delete started in that window would overwrite it and the first
   * `finally` would clear the second's flag. Which row is going is said by the
   * row itself, below.
   */
  protected readonly busy: Signal<boolean> = computed(() => this.saving() || this.deletingId() !== null);

  /**
   * Why the list is not on screen, as a translate key.
   *
   * Rendered inline with a retry rather than in a snackbar: a transient message
   * cannot explain an area that stays empty after it disappears.
   */
  protected readonly loadFailureKey: WritableSignal<string | null> = signal<string | null>(null);

  /** Why the form was refused, as a translate key. Cleared as soon as it changes. */
  protected readonly formFailureKey: WritableSignal<string | null> = signal<string | null>(null);

  private readonly panel: Signal<StudentPanelComponent | undefined> = viewChild(StudentPanelComponent);

  private readonly addButton: Signal<ElementRef<HTMLElement>> = viewChild.required('addButton', { read: ElementRef });

  /** What had the focus when the form opened, so closing it can give the focus back. */
  private openedFrom: HTMLElement | null = null;

  constructor() {
    // The message goes when its cause goes, not when the teacher presses Add
    // again — otherwise a corrected name still reads as rejected. Same shape as
    // `TemplatePanelComponent`; the whole group rather than one control, because
    // any of the four can be what the failure was about.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.formFailureKey.set(null));
  }

  /**
   * The roster only mounts behind `authGuard`, which holds until the session
   * stops being `resolving` — so the uid the service needs is already known.
   */
  public ngOnInit(): void {
    // The service cache outlives this component, but the component does not:
    // `/students` is a route, so leaving for the reports and coming back
    // destroys and re-creates it — and this slice added the header nav that
    // makes that round trip one click. Mounting is therefore not evidence that
    // anything changed, and reloading on every mount would spend a full-
    // collection read per visit against the Spark budget. Retry is the explicit
    // refresh.
    if (this.studentsService.hasFreshRoster()) {
      return;
    }

    void this.reload();
  }

  protected async reload(): Promise<void> {
    this.loading.set(true);
    this.loadFailureKey.set(null);

    try {
      const result: StudentsResult<readonly Student[]> = await this.studentsService.load();

      if (!result.ok) {
        this.loadFailureKey.set(FAILURE_KEYS[result.failure]);
      }
    } finally {
      this.loading.set(false);
    }
  }

  /** One handler for both modes — `editingId` is what decides which. */
  protected async submit(): Promise<void> {
    // `(ngSubmit)` fires on Enter as well as on the button, and Enter does not
    // see the button's `[disabled]="saving()"`. Without uniqueness in
    // `StudentsService` a second submit during the round-trip writes a second
    // document instead of being rejected.
    if (this.saving()) {
      return;
    }

    const identity: StudentIdentity = readStudentForm(this.form);
    const localFailure: StudentsFailure | null = this.studentsService.validate(identity);

    // Checked here as well as in the service so an unusable student costs a
    // message rather than a round-trip.
    if (localFailure !== null) {
      this.formFailureKey.set(FAILURE_KEYS[localFailure]);

      return;
    }

    this.formFailureKey.set(null);
    this.saving.set(true);

    const studentId: string | null = this.editingId();

    try {
      const result: StudentsResult<Student> =
        studentId === null
          ? await this.studentsService.create({ identity })
          : await this.studentsService.update(studentId, { identity });

      if (!result.ok) {
        if (FORM_FAILURES.includes(result.failure)) {
          this.formFailureKey.set(FAILURE_KEYS[result.failure]);
        } else {
          this.notify(FAILURE_KEYS[result.failure]);
        }

        return;
      }

      this.closeForm();
      this.notify(studentId === null ? 'students.saved' : 'students.updated');

      // A new student hidden by the current filter would look like a failed save.
      if (studentId === null && !this.visibleStudents().some(({ id }: Student) => id === result.value.id)) {
        this.search.set('');
        this.studentClass.set(null);
      }

      // A save is reachable while the list is not: adding stays available after
      // a failed load, and the failure branch wins over the list in the template. In that state the roster is still showing its retry and
      // the just-saved student is listed nowhere — the teacher is told the save
      // worked and shown a screen that contradicts it.
      //
      // Only on the failure path: the service appends the saved student to its
      // cache, so an unconditional reload here would spend a Firestore read per
      // save against the Spark budget for nothing. Same shape and same reason as
      // `TemplatePanelComponent.save()`.
      if (this.loadFailureKey() !== null) {
        await this.reload();
      }
    } finally {
      this.saving.set(false);
    }
  }

  protected add(): void {
    this.editingId.set(null);
    this.formFailureKey.set(null);
    resetStudentForm(this.form);

    this.openForm();
  }

  protected edit(student: Student): void {
    this.editingId.set(student.id);
    this.formFailureKey.set(null);

    this.form.setValue({
      studentName: student.identity.studentName,
      name: student.identity.name ?? '',
      sex: student.identity.sex,
      class: student.identity.class,
    });

    this.openForm();
  }

  /** The row actions below 1024 px, where there is no room for a button each. */
  protected async openActions(student: Student): Promise<void> {
    const sheetRef = this.bottomSheet.open<StudentActionsSheetComponent, Student, StudentAction>(
      StudentActionsSheetComponent,
      { data: student, ariaLabel: this.translate.instant('students.actionsFor', this.nameParams(student)) }
    );

    const action: StudentAction | undefined = await firstValueFrom(sheetRef.afterDismissed());

    if (action === 'edit') {
      this.edit(student);
    } else if (action === 'delete') {
      await this.remove(student);
    } else if (action === 'report') {
      await this.chooseReport(student);
    }
  }

  /**
   * Opens the chosen report with this student already picked.
   *
   * The id travels through an in-memory service rather than the address, so a
   * reload does not pick the student a second time and no id reaches the history.
   * A navigation the shell refuses leaves nothing waiting. A superseded one
   * also resolves `false`, so only this call's own request is cleared: a later
   * choice, of another student or another report, must keep waiting.
   */
  protected async writeReport(student: Student, report: Tab): Promise<void> {
    this.handoff.request(student.id, report.id);

    if (
      !(await this.router.navigateByUrl('/')) &&
      this.handoff.studentId() === student.id &&
      this.handoff.reportId() === report.id
    ) {
      this.handoff.clear();
    }
  }

  protected closeForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
    this.formFailureKey.set(null);
    resetStudentForm(this.form);

    // After the render: the row may have moved, and its button was disabled
    // during the save. A row that is gone leaves the Add button.
    afterNextRender(
      () => {
        const target: HTMLElement | null = this.openedFrom?.isConnected
          ? this.openedFrom
          : this.addButton().nativeElement.querySelector('button');

        this.openedFrom = null;
        target?.focus();
      },
      { injector: this.injector }
    );
  }

  protected initials(student: Student): string {
    return studentInitials(student.identity.studentName);
  }

  protected classLabelKey(student: Student): string {
    return classLabelKey(student.identity.class ?? '');
  }

  protected nameParams(student: Student): { name: string } {
    return { name: student.identity.studentName };
  }

  protected async remove(student: Student): Promise<void> {
    const confirmed: boolean = await this.confirm({
      titleKey: 'students.confirmDelete.title',
      messageKey: 'students.confirmDelete.message',
      messageParams: this.nameParams(student),
      confirmKey: 'students.confirmDelete.confirm',
      cancelKey: 'students.cancel',
      confirmVariant: 'danger',
    });

    if (!confirmed) {
      return;
    }

    this.deletingId.set(student.id);

    try {
      const result: StudentsResult<void> = await this.studentsService.remove(student.id);

      // A row being edited that is then deleted would leave the form pointing at
      // a student that no longer exists, and the next save would be an update
      // against a missing document.
      if (result.ok && this.editingId() === student.id) {
        this.closeForm();
      }

      this.notify(result.ok ? 'students.deleted' : FAILURE_KEYS[result.failure]);
    } finally {
      this.deletingId.set(null);
    }
  }

  /** The desktop menu's counterpart below 1024 px. Closing the sheet without a choice writes nothing. */
  private async chooseReport(student: Student): Promise<void> {
    const sheetRef = this.bottomSheet.open<ReportTypeSheetComponent, ReportTypeSheetData, Tab>(
      ReportTypeSheetComponent,
      {
        data: { activeTabId: null },
        ariaLabel: this.translate.instant('students.writeReportFor', this.nameParams(student)),
      }
    );
    const report: Tab | undefined = await firstValueFrom(sheetRef.afterDismissed());

    if (report) {
      await this.writeReport(student, report);
    }
  }

  /** Also moves an already open form to another student, so the cursor goes to the first field each time. */
  private openForm(): void {
    this.openedFrom = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.formOpen.set(true);

    afterNextRender(() => this.panel()?.focusFirstField(), { injector: this.injector });
  }

  private async confirm(data: ConfirmDialogData): Promise<boolean> {
    const dialogRef: MatDialogRef<ConfirmDialogComponent, boolean> = this.dialog.open<
      ConfirmDialogComponent,
      ConfirmDialogData,
      boolean
    >(ConfirmDialogComponent, { data, width: '480px' });

    // Escape and a backdrop click both close with `undefined`. Only an explicit
    // confirm counts.
    return (await firstValueFrom(dialogRef.afterClosed())) === true;
  }

  /**
   * `instant` rather than `get`, because `MatSnackBar.open` takes a string and
   * not an observable. The duration is passed rather than left to Material,
   * whose default is `0` — "never dismiss".
   */
  private notify(messageKey: string): void {
    this.snackBar.open(this.translate.instant(messageKey), undefined, { duration: SNACKBAR_DURATION_MS });
  }
}
