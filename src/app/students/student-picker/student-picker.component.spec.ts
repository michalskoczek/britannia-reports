import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { SnackbarMessage } from '../../shared/components/snackbar/snackbar-message';
import { SnackbarService } from '../../shared/services/snackbar.service';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { of } from 'rxjs';
import { SessionService } from '../../auth/session.service';
import { SessionState } from '../../model/auth.interface';
import { StudentIdentity } from '../../model/student.interface';
import { SelectOptions } from '../../shared/components/form/select/select-options';
import { SelectComponent } from '../../shared/components/form/select/select.component';
import { Sex } from '../../shared/enum/sex.enum';
import { translateTestingProviders } from '../../shared/testing/translate-testing';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../templates/confirm-dialog/confirm-dialog.component';
import { ReportStudentHandoffService } from '../report-student-handoff.service';
import { STUDENT_IDENTITY_DEFAULTS } from '../student-domain';
import { StudentFormComponent, StudentFormControls } from '../student-form/student-form.component';
import { StoredStudent, StudentsGateway } from '../students.gateway';
import { StudentPickerComponent } from './student-picker.component';

/**
 * Driven against the real `StudentsService` behind a fake `StudentsGateway`, the
 * arrangement `template-panel.component.spec.ts` established.
 *
 * Faking the service would mean asserting the panel against a fake of the very
 * logic — the uid-gated cache, the tolerant read, the error classification — that
 * decides what the panel shows. The gateway is the seam that exists to be faked.
 *
 * `MatDialog.open` is spied rather than rendered: `confirm-dialog.component.spec.ts`
 * owns the dialog's own behaviour, and what matters here is which question the
 * panel asks and whether it acts only on a yes.
 */
describe('StudentPickerComponent', () => {
  const UID = 'firebase-uid-anna';

  let sessionState: WritableSignal<SessionState>;
  let gateway: { list: jasmine.Spy; create: jasmine.Spy; update: jasmine.Spy; remove: jasmine.Spy };
  let snackbar: jasmine.SpyObj<SnackbarService>;
  let dialogOpen: jasmine.Spy;
  let applied: StudentIdentity[];
  let fixture: ComponentFixture<StudentPickerComponent>;

  const identity = (overrides: Partial<StudentIdentity> = {}): StudentIdentity => ({
    ...STUDENT_IDENTITY_DEFAULTS,
    ...overrides,
  });

  const JAN: StudentIdentity = identity({
    studentName: 'Jan Kowalski',
    name: 'Jaś',
    sex: Sex.MALE,
    class: 'Klasa 5 szkoły podstawowej',
  });

  const ZOSIA: StudentIdentity = identity({
    studentName: 'Zofia Nowak',
    name: 'Zosia',
    sex: Sex.FEMALE,
    class: 'Klasa 6 szkoły podstawowej',
  });

  const stored = (id: string, studentIdentity: StudentIdentity): StoredStudent => ({
    id,
    data: { schemaVersion: 1, identity: studentIdentity },
  });

  const firebaseError = (code: string): Error => Object.assign(new Error(code), { code });

  /** Escape and a backdrop click close with `undefined`; only `true` is a yes. */
  const dialogClosingWith = (result: boolean | undefined): MatDialogRef<ConfirmDialogComponent, boolean> =>
    ({ afterClosed: () => of(result) }) as unknown as MatDialogRef<ConfirmDialogComponent, boolean>;

  const render = async (currentIdentity: StudentIdentity = identity()): Promise<void> => {
    fixture = TestBed.createComponent(StudentPickerComponent);
    fixture.componentRef.setInput('currentIdentity', currentIdentity);

    applied = [];
    fixture.componentInstance.apply.subscribe((payload: StudentIdentity) => applied.push(payload));

    fixture.detectChanges();

    // The roster load starts in `ngOnInit`; without settling it every assertion
    // below would see the loading state.
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const settle = async (): Promise<void> => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const select = (): SelectComponent => fixture.debugElement.query(By.directive(SelectComponent)).componentInstance;

  /**
   * What the select currently holds, read through the outer control the picker
   * owns — `app-select` is a `ControlValueAccessor`, so `ngControl.value` is the
   * public way to that value.
   */
  const selectedId = (): string | null => (select().ngControl?.value ?? null) as string | null;

  /**
   * One pick, as `mat-select` performs it: the id is written back through the
   * `ControlValueAccessor` first, and only then does `selectionChange` fire.
   *
   * Both halves matter. The panel reacts to the output — but the revert after a
   * dismissed confirmation is about the control, which by that point already
   * holds the new id. Emitting the output alone would leave the control empty and
   * make the revert look like a no-op. Opening the real overlay would test
   * Material rather than the panel.
   */
  const pick = async (studentId: string): Promise<void> => {
    const selectComponent: SelectComponent = select();

    selectComponent.ngControl!.control!.setValue(studentId);
    selectComponent.selectionChange.emit(studentId);

    await settle();
  };

  const optionLabels = (): string[] =>
    (select().itemList() as SelectOptions<string>[]).map((option: SelectOptions<string>) => option.label);

  const click = async (selector: string): Promise<void> => {
    (fixture.nativeElement.querySelector(selector) as HTMLButtonElement).click();

    await settle();
  };

  /**
   * The group the picker owns, reached through the child that renders it — the
   * same object, and the only public route to it from a spec.
   */
  const quickAddForm = (): FormGroup<StudentFormControls> =>
    (fixture.debugElement.query(By.directive(StudentFormComponent)).componentInstance as StudentFormComponent).form();

  /**
   * What the quick-add's controls hold — `name` is non-nullable there, unlike the
   * `StudentIdentity` field it becomes once the service has normalized it.
   */
  interface QuickAddValues {
    studentName?: string;
    name?: string;
    sex?: Sex | null;
    class?: string | null;
  }

  /** Expand the quick-add area and type a student into it. */
  const openQuickAdd = async (values: QuickAddValues = {}): Promise<void> => {
    await click('button.student-picker-quick-add-toggle');

    quickAddForm().patchValue({ studentName: '', name: '', sex: null, class: null, ...values });

    await settle();
  };

  const submitQuickAdd = async (): Promise<void> => click('.student-picker-quick-add-submit button');

  /**
   * Enter on the first element matching `selector` inside the quick-add area.
   *
   * The handler is bound to the whole form element, so what it does depends on
   * where the key came from — which makes the event target the thing under test
   * rather than an implementation detail.
   */
  const enterOn = async (selector: string): Promise<void> => {
    const host: HTMLElement = fixture.nativeElement.querySelector('.student-picker-quick-add');

    host.querySelector(selector)!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    await settle();
  };

  const text = (selector: string): string | null => {
    const element: HTMLElement | null = fixture.nativeElement.querySelector(selector);

    return element === null ? null : element.textContent!.trim();
  };

  const snackbarMessages = (): SnackbarMessage[] => snackbar.show.calls.allArgs().map(([message]) => message);

  const dialogData = (): ConfirmDialogData => dialogOpen.calls.mostRecent().args[1].data as ConfirmDialogData;

  beforeEach(async () => {
    sessionState = signal<SessionState>({
      status: 'authorized',
      uid: UID,
      email: 'anna.kowalska@britannia.pl',
      role: 'teacher',
    });

    gateway = {
      list: jasmine.createSpy('list').and.resolveTo([]),
      create: jasmine.createSpy('create').and.resolveTo('new-id'),
      update: jasmine.createSpy('update').and.resolveTo(),
      remove: jasmine.createSpy('remove').and.resolveTo(),
    };

    snackbar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);

    await TestBed.configureTestingModule({
      imports: [StudentPickerComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: StudentsGateway, useValue: gateway },
        { provide: SessionService, useValue: { state: sessionState } },
        { provide: SnackbarService, useValue: snackbar },
      ],
    }).compileComponents();

    dialogOpen = spyOn(TestBed.inject(MatDialog), 'open').and.returnValue(dialogClosingWith(true));
  });

  describe('the roster', () => {
    it('explains an empty roster instead of offering an empty select', async () => {
      await render();

      expect(text('.student-picker-note')).toBe('students.picker.empty');
      expect(fixture.debugElement.query(By.directive(SelectComponent))).toBeNull();
    });

    it('offers the teacher`s students, sorted by the service', async () => {
      gateway.list.and.resolveTo([stored('zosia', ZOSIA), stored('jan', JAN)]);

      await render();

      expect(optionLabels()).toEqual(['Jan Kowalski', 'Zofia Nowak']);
    });

    it('reports a failed load inline with a retry, not in a snackbar', async () => {
      spyOn(console, 'error');
      gateway.list.and.rejectWith(firebaseError('unavailable'));

      await render();

      // A snackbar disappears; the area it was explaining stays empty.
      expect(text('.student-picker-failure')).toContain('students.errors.offline');
      expect(snackbar.show).not.toHaveBeenCalled();
    });

    it('loads the roster again when the retry is pressed', async () => {
      spyOn(console, 'error');
      gateway.list.and.rejectWith(firebaseError('unavailable'));

      await render();

      gateway.list.and.resolveTo([stored('jan', JAN)]);
      (fixture.nativeElement.querySelector('.student-picker-failure button') as HTMLButtonElement).click();
      await settle();

      expect(fixture.nativeElement.querySelector('.student-picker-failure')).toBeNull();
      expect(optionLabels()).toEqual(['Jan Kowalski']);
    });

    it('does not read the collection again when the roster is already cached', async () => {
      // The shell mounts this tab through `NgComponentOutlet`, so it is
      // re-created on every tab switch. The service cache outlives it and is
      // written by `create` / `update` / `remove`, so a remount is not evidence
      // that anything changed — and a read per visit is a real cost against the
      // Spark budget. Retry is the explicit refresh.
      gateway.list.and.resolveTo([stored('jan', JAN)]);

      await render();
      expect(gateway.list).toHaveBeenCalledTimes(1);

      await render();
      expect(gateway.list).toHaveBeenCalledTimes(1);
      // Still on screen, served from the cache rather than from a second read.
      expect(optionLabels()).toEqual(['Jan Kowalski']);
    });
  });

  describe('a student handed over from the roster', () => {
    let handoff: ReportStudentHandoffService;

    beforeEach(() => {
      handoff = TestBed.inject(ReportStudentHandoffService);
      gateway.list.and.resolveTo([stored('jan', JAN), stored('zosia', ZOSIA)]);
    });

    it('is picked once, through the same path as a choice in the select', async () => {
      handoff.request('zosia', 'semester-report');

      await render();

      expect(applied).toEqual([ZOSIA]);
      expect(selectedId()).toBe('zosia');
      expect(dialogOpen).not.toHaveBeenCalled();
      expect(handoff.studentId()).toBeNull();

      // A remount, as a tab switch causes, does not pick the student again.
      await render();

      expect(applied).toEqual([]);
    });

    it('is picked from a roster that was already cached', async () => {
      await render();

      handoff.request('jan', 'semester-report');
      await render();

      expect(gateway.list).toHaveBeenCalledTimes(1);
      expect(applied).toEqual([JAN]);
    });

    it('is dropped when the id is not on this teacher`s roster', async () => {
      handoff.request('someone-else', 'semester-report');

      await render();

      expect(applied).toEqual([]);
      expect(selectedId()).toBeNull();
      expect(handoff.studentId()).toBeNull();
    });

    it('waits for the retry when the roster fails to load', async () => {
      spyOn(console, 'error');
      gateway.list.and.rejectWith(firebaseError('unavailable'));
      handoff.request('jan', 'semester-report');

      await render();

      expect(applied).toEqual([]);
      expect(handoff.studentId()).toBe('jan');

      gateway.list.and.resolveTo([stored('jan', JAN)]);
      (fixture.nativeElement.querySelector('.student-picker-failure button') as HTMLButtonElement).click();
      await settle();

      expect(applied).toEqual([JAN]);
      expect(selectedId()).toBe('jan');
      expect(handoff.studentId()).toBeNull();
    });

    it('is left for the next picker when this one is removed during the load', async () => {
      let finishLoad: (students: StoredStudent[]) => void = () => undefined;
      gateway.list.and.returnValue(new Promise<StoredStudent[]>((resolve) => (finishLoad = resolve)));
      handoff.request('jan', 'semester-report');

      fixture = TestBed.createComponent(StudentPickerComponent);
      fixture.componentRef.setInput('currentIdentity', identity());
      applied = [];
      fixture.componentInstance.apply.subscribe((payload: StudentIdentity) => applied.push(payload));
      fixture.detectChanges();

      fixture.destroy();
      finishLoad([stored('jan', JAN)]);
      await new Promise<void>((resolve) => setTimeout(resolve));

      expect(applied).toEqual([]);
      expect(handoff.studentId()).toBe('jan');
    });
  });

  describe('picking a student', () => {
    beforeEach(() => {
      gateway.list.and.resolveTo([stored('jan', JAN), stored('zosia', ZOSIA)]);
    });

    it('emits without asking when the report holds nothing yet', async () => {
      await render();

      await pick('jan');

      expect(dialogOpen).not.toHaveBeenCalled();
      expect(applied).toEqual([JAN]);
      expect(selectedId()).toBe('jan');
      expect(snackbarMessages()).toEqual([{ type: 'success', title: 'students.picker.applied' }]);
    });

    it('lists overwritten and cleared fields separately before emitting', async () => {
      // The report already describes Jan, and this Zosia has no class stored — so
      // three fields are replaced and one is emptied. The dialog has to say which
      // is which: "will be replaced" and "will be cleared" are different promises.
      const zosiaWithoutClass: StudentIdentity = identity({ ...ZOSIA, class: null });

      gateway.list.and.resolveTo([stored('jan', JAN), stored('zosia', zosiaWithoutClass)]);

      await render(JAN);
      await pick('zosia');

      expect(dialogOpen).toHaveBeenCalled();
      expect(dialogData().itemGroups).toEqual([
        {
          titleKey: 'students.picker.confirmApply.overwritten',
          items: ['students.fields.studentName', 'students.fields.name', 'students.fields.sex'],
        },
        { titleKey: 'students.picker.confirmApply.cleared', items: ['students.fields.class'] },
      ]);
      expect(applied).toEqual([zosiaWithoutClass]);
      expect(selectedId()).toBe('zosia');
    });

    it('emits nothing and puts the select back when the prompt is cancelled', async () => {
      await render(identity({ ...JAN }));

      // Land on a student first, so there is a previous selection to revert to.
      await pick('jan');
      expect(selectedId()).toBe('jan');

      dialogOpen.and.returnValue(dialogClosingWith(false));
      await pick('zosia');

      expect(applied).toEqual([JAN]);
      // The select says who the report is about. Leaving it on Zosia while the
      // form still describes Jan would say the wrong thing about the form.
      expect(selectedId()).toBe('jan');
    });

    it('emits nothing when the prompt is dismissed rather than answered', async () => {
      // Escape and a backdrop click both close with `undefined`.
      dialogOpen.and.returnValue(dialogClosingWith(undefined));

      await render(identity({ ...JAN }));

      await pick('zosia');

      expect(applied).toEqual([]);
      expect(selectedId()).toBeNull();
    });

    it('asks nothing when the picked student is the one the report already describes', async () => {
      await render(identity({ ...JAN }));

      await pick('jan');

      expect(dialogOpen).not.toHaveBeenCalled();
      expect(applied).toEqual([JAN]);
    });
  });

  /**
   * The point of the quick-add is that it is reachable without leaving the shell:
   * `/students` is a route, so sending the teacher there to add one student
   * destroys the half-written report. What these cases hold in place is that
   * adding from here is the *same* action as picking — same diff, same
   * confirmation, same revert — plus one create the pick does not do.
   */
  describe('quick-adding a student', () => {
    /** What `StudentsService.create` normalizes the typed values into. */
    const OLA: StudentIdentity = identity({ studentName: 'Ola Nowak', sex: Sex.FEMALE });

    it('refuses an unusable student without spending a round-trip', async () => {
      await render();

      // No name: `validate` rejects it locally, and Firestore never hears about
      // it. The message is inline, under the field it is about.
      await openQuickAdd({ sex: Sex.FEMALE });
      await submitQuickAdd();

      expect(gateway.create).not.toHaveBeenCalled();
      expect(text('.student-form-error')).toBe('students.errors.nameRequired');
      expect(applied).toEqual([]);
    });

    it('creates the student, selects them, and fills the report in one action', async () => {
      await render();

      await openQuickAdd({ studentName: 'Ola Nowak', sex: Sex.FEMALE });
      await submitQuickAdd();

      expect(gateway.create).toHaveBeenCalledTimes(1);
      expect(applied).toEqual([OLA]);
      expect(selectedId()).toBe('new-id');
      // Collapsed and blank again, so the panel is back to its ordinary shape.
      expect(fixture.nativeElement.querySelector('.student-picker-quick-add')).toBeNull();
      expect(snackbarMessages()).toEqual([
        { type: 'success', title: 'students.picker.quickAdd.added', description: 'students.picker.applied' },
      ]);
    });

    it('asks the same question a manual pick would before overwriting the form', async () => {
      await render(JAN);

      await openQuickAdd({ studentName: 'Ola Nowak', sex: Sex.FEMALE });
      await submitQuickAdd();

      expect(dialogOpen).toHaveBeenCalled();
      expect(dialogData().itemGroups).toEqual([
        {
          titleKey: 'students.picker.confirmApply.overwritten',
          items: ['students.fields.studentName', 'students.fields.sex'],
        },
        {
          titleKey: 'students.picker.confirmApply.cleared',
          items: ['students.fields.name', 'students.fields.class'],
        },
      ]);
      expect(applied).toEqual([OLA]);
      expect(selectedId()).toBe('new-id');
    });

    it('keeps the created student but leaves the report alone when the prompt is cancelled', async () => {
      dialogOpen.and.returnValue(dialogClosingWith(false));

      await render(JAN);

      await openQuickAdd({ studentName: 'Ola Nowak', sex: Sex.FEMALE });
      await submitQuickAdd();

      // The create is not undone — the student belongs on the roster either way.
      // Only the write into the report was refused, so the select goes back to
      // saying nothing rather than naming a student the form does not describe.
      expect(gateway.create).toHaveBeenCalledTimes(1);
      expect(applied).toEqual([]);
      expect(selectedId()).toBeNull();
      expect(snackbarMessages()).toEqual([{ type: 'success', title: 'students.picker.quickAdd.added' }]);
    });

    it('reports a refused create in the snackbar and leaves the selection alone', async () => {
      spyOn(console, 'error');
      gateway.list.and.resolveTo([stored('jan', JAN)]);
      gateway.create.and.rejectWith(firebaseError('permission-denied'));

      await render();

      await pick('jan');
      await openQuickAdd({ studentName: 'Ola Nowak', sex: Sex.FEMALE });
      await submitQuickAdd();

      // Nothing the teacher typed is wrong, so the message is about the store and
      // belongs in the snackbar — and the form stays open with the values in it.
      expect(snackbarMessages()).toEqual([
        { type: 'success', title: 'students.picker.applied' },
        {
          type: 'error',
          title: 'snackbar.noStudentsAccess.title',
          description: 'snackbar.noStudentsAccess.description',
        },
      ]);
      expect(text('.student-form-error')).toBeNull();
      expect(selectedId()).toBe('jan');
      expect(applied).toEqual([JAN]);
    });

    it('does not re-read the collection when the roster is already on screen', async () => {
      await render();
      expect(gateway.list).toHaveBeenCalledTimes(1);

      await openQuickAdd({ studentName: 'Ola Nowak', sex: Sex.FEMALE });
      await submitQuickAdd();

      // The service appends the created student to its own cache, so a reload
      // here would be a full-collection read against the Spark budget for a list
      // that is already correct.
      expect(gateway.list).toHaveBeenCalledTimes(1);
    });

    it('re-reads the collection when the create followed a failed load', async () => {
      spyOn(console, 'error');
      gateway.list.and.rejectWith(firebaseError('unavailable'));

      await render();

      // `create` sets `loadedFor` on success, so without this the cache would
      // hold exactly the one new student — a one-entry roster that looks
      // complete, with every previously-added student silently missing.
      gateway.list.and.resolveTo([stored('jan', JAN), stored('new-id', OLA)]);

      await openQuickAdd({ studentName: 'Ola Nowak', sex: Sex.FEMALE });
      await submitQuickAdd();

      expect(gateway.list).toHaveBeenCalledTimes(2);
      expect(optionLabels()).toEqual(['Jan Kowalski', 'Ola Nowak']);
      expect(selectedId()).toBe('new-id');
    });

    it('ignores Enter from the class select, which opens its panel on it', async () => {
      await render();

      // `class` is optional, so this student would pass `validate` and be created
      // half-finished. `mat-select` opens its panel on Enter and does not stop
      // the event, so an unfiltered handler would submit while the dropdown was
      // opening — and `mat-select`'s own `preventDefault` is what keeps the
      // report's form from submitting once this handler declines to act.
      await openQuickAdd({ studentName: 'Ola Nowak', sex: Sex.FEMALE });
      await enterOn('mat-select');

      expect(gateway.create).not.toHaveBeenCalled();
      expect(applied).toEqual([]);

      // The same key in a text field still saves, which is the whole point of the
      // handler.
      await enterOn('input');

      expect(gateway.create).toHaveBeenCalledTimes(1);
      expect(applied).toEqual([OLA]);
    });

    it('saves on Enter from a sex radio instead of submitting the report', async () => {
      await render();
      await openQuickAdd({ studentName: 'Ola Nowak', sex: Sex.FEMALE });

      // A radio submits its form on Enter, and the form around this panel
      // downloads a PDF. Only a prevented default stops that.
      const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });

      fixture.nativeElement.querySelector('.student-picker-quick-add input[type="radio"]').dispatchEvent(enter);
      await settle();

      expect(enter.defaultPrevented).toBeTrue();
      expect(gateway.create).toHaveBeenCalledTimes(1);
      expect(applied).toEqual([OLA]);
    });

    it('creates one student when Enter is pressed twice during the round-trip', async () => {
      let releaseCreate!: (id: string) => void;

      gateway.create.and.returnValue(
        new Promise<string>((resolve: (id: string) => void) => {
          releaseCreate = resolve;
        }),
      );

      await render();

      await openQuickAdd({ studentName: 'Ola Nowak', sex: Sex.FEMALE });

      // Both before the create resolves — the buttons carry `[disabled]`, but
      // Enter reaches the method directly and cannot see it. `StudentsService`
      // has no uniqueness check, so a second write would be a second child.
      await enterOn('input');
      await enterOn('input');

      expect(gateway.create).toHaveBeenCalledTimes(1);

      releaseCreate('new-id');
      await settle();

      expect(gateway.create).toHaveBeenCalledTimes(1);
      expect(applied).toEqual([OLA]);
    });
  });
  describe('as the "Uczeń" column of the context strip', () => {
    it('shows the initials and who the report is about under the dropdown', async () => {
      gateway.list.and.resolveTo([stored('jan', JAN)]);
      await render(JAN);

      expect(text('.student-picker-avatar')).toBe('JK');
      expect(text('.student-picker-identity')!.replace(/\s+/g, ' ')).toBe(
        'Jaś · male · grade5PrimarySchool',
      );
    });

    it('shows no identity line while the report names nobody', async () => {
      gateway.list.and.resolveTo([stored('jan', JAN)]);
      await render();

      expect(fixture.nativeElement.querySelector('.student-picker-identity')).toBeNull();
      expect(fixture.nativeElement.querySelector('.student-picker-avatar--empty')).not.toBeNull();
    });
  });
});
