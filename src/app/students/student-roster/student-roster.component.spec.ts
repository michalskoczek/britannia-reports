import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatBottomSheet, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { SnackbarMessage } from '../../shared/components/snackbar/snackbar-message';
import { SnackbarService } from '../../shared/services/snackbar.service';
import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { Student, StudentDraft, StudentIdentity } from '../../model/student.interface';
import { Sex } from '../../shared/enum/sex.enum';
import { LayoutService } from '../../shared/services/layout.service';
import { translateTestingProviders } from '../../shared/testing/translate-testing';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../templates/confirm-dialog/confirm-dialog.component';
import { ReportStudentHandoffService } from '../report-student-handoff.service';
import { STUDENT_IDENTITY_DEFAULTS } from '../student-domain';
import { StudentsFailure, StudentsResult, StudentsService } from '../students.service';
import { TranslateService } from '@ngx-translate/core';
import { ReportTypeSheetComponent } from '../../shared/components/UI/report-nav/report-type-sheet/report-type-sheet.component';
import { Tab } from '../../model/tab.interface';
import { TabData } from '../../shared/static-data/tab-data';
import { StudentAction, StudentActionsSheetComponent } from './student-actions-sheet/student-actions-sheet.component';
import { StudentRosterComponent } from './student-roster.component';

/**
 * Driven against a fake `StudentsService`.
 *
 * The service's own decisions — sort order, the cache guarded on uid, error
 * classification — are covered against a fake gateway in
 * `students.service.spec.ts`. What is left for this file is the half a teacher
 * can actually reach: which method a press calls, what the form does afterwards,
 * and whether a destructive action waits for a yes.
 *
 * The fake keeps `validate` real, because the component calls it before writing
 * and a fake that always said "fine" would hide exactly that pre-check.
 *
 * `MatDialog.open` is spied rather than rendered: `confirm-dialog.component.spec.ts`
 * owns the dialog's behaviour, and what matters here is which question the
 * roster asks and whether it acts only on a yes.
 */
describe('StudentRosterComponent', () => {
  let listed: WritableSignal<readonly Student[]>;
  let service: {
    students: WritableSignal<readonly Student[]>;
    validate: (identity: StudentIdentity) => StudentsFailure | null;
    hasFreshRoster: jasmine.Spy;
    load: jasmine.Spy;
    create: jasmine.Spy;
    update: jasmine.Spy;
    remove: jasmine.Spy;
  };
  let snackbar: jasmine.SpyObj<SnackbarService>;
  let dialogOpen: jasmine.Spy;
  let navigate: jasmine.Spy;
  let isDesktop: WritableSignal<boolean>;
  let fixture: ComponentFixture<StudentRosterComponent>;

  const identity = (overrides: Partial<StudentIdentity> = {}): StudentIdentity => ({
    ...STUDENT_IDENTITY_DEFAULTS,
    studentName: 'Jan Kowalski',
    sex: Sex.MALE,
    ...overrides,
  });

  const student = (id: string, overrides: Partial<StudentIdentity> = {}): Student => ({
    id,
    identity: identity(overrides),
    createdAt: null,
  });

  const ok = <T>(value: T): StudentsResult<T> => ({ ok: true, value });
  const failed = <T>(failure: StudentsFailure): StudentsResult<T> => ({ ok: false, failure });

  /** Escape and a backdrop click close with `undefined`; only `true` is a yes. */
  const dialogClosingWith = (result: boolean | undefined): MatDialogRef<ConfirmDialogComponent, boolean> =>
    ({ afterClosed: () => of(result) }) as unknown as MatDialogRef<ConfirmDialogComponent, boolean>;

  const settle = async (): Promise<void> => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const render = async (): Promise<void> => {
    fixture = TestBed.createComponent(StudentRosterComponent);
    fixture.detectChanges();

    // The list load starts in `ngOnInit`; without settling it every assertion
    // below would see the loading state.
    await settle();
  };

  const field = (control: 'studentName' | 'name'): HTMLInputElement =>
    fixture.nativeElement.querySelector(`app-input-text[formControlName="${control}"] input`) as HTMLInputElement;

  const type = (control: 'studentName' | 'name', value: string): void => {
    const input: HTMLInputElement = field(control);

    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  /** Through the radio rather than the control: it proves the segment is wired to this form. */
  const chooseSex = async (sex: Sex): Promise<void> => {
    (fixture.nativeElement.querySelector(`app-segment input[value="${sex}"]`) as HTMLInputElement).click();
    await settle();
  };

  /**
   * Picks an option the way a teacher does: open the panel, click the entry.
   *
   * `optionKey` is the option's translate key, because that is what an untranslated
   * `mat-option` renders — `translateTestingProviders` loads no bundle. Going
   * through the overlay rather than setting the control directly is what proves
   * `app-select`'s value accessor is actually wired to this form; a `setValue`
   * would pass even if the control were never bound.
   */
  const chooseClass = async (optionKey: string): Promise<void> => {
    const trigger: HTMLElement = fixture.nativeElement.querySelector(
      'app-select[formControlName="class"] .mat-mdc-select-trigger'
    ) as HTMLElement;

    trigger.click();
    await settle();

    // The panel renders into the overlay container, outside the fixture.
    const options: HTMLElement[] = Array.from(document.querySelectorAll('mat-option'));
    const option: HTMLElement | undefined = options.find(
      (entry: HTMLElement) => entry.textContent!.trim() === optionKey
    );

    if (option === undefined) {
      throw new Error(`No option "${optionKey}" in the class select`);
    }

    option.click();
    await settle();
  };

  const submit = (): void => {
    (fixture.nativeElement.querySelector('form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { cancelable: true })
    );
  };

  const query = <T extends HTMLElement>(selector: string): T | null => fixture.nativeElement.querySelector(selector);

  const click = async (selector: string): Promise<void> => {
    query<HTMLButtonElement>(selector)!.click();
    await settle();
  };

  const openAdd = (): Promise<void> => click('.add button');

  const panel = (): HTMLElement | null => query('app-student-panel');

  const submitLabel = (): string => query('.submit button')!.textContent!.trim();

  const escape = async (target: HTMLElement): Promise<void> => {
    // The CDK overlay still reads `keyCode`.
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true, cancelable: true }));
    await settle();
  };

  const search = (value: string): void => {
    const input: HTMLInputElement = query<HTMLInputElement>('.search-input')!;

    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  const chips = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll('.chip'));

  const chipTexts = (): string[] => chips().map((chip) => chip.textContent!.trim().replace(/\s+/g, ' '));

  const pressedChip = (): string =>
    chips()
      .find((chip) => chip.getAttribute('aria-pressed') === 'true')!
      .textContent!.trim()
      .replace(/\s+/g, ' ');

  const rows = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll('.item'));

  const listedNames = (): string[] => rows().map((row) => row.querySelector('.name')!.textContent!.trim());

  const rowButton = (index: number, action: 'report' | 'edit' | 'delete' | 'more'): HTMLButtonElement =>
    rows()[index].querySelector<HTMLButtonElement>(`.${action}`)!;

  /** The menu renders into the overlay container, outside the fixture. */
  const menuItems = (): HTMLButtonElement[] => Array.from(document.querySelectorAll('.mat-mdc-menu-panel [role="menuitem"]'));

  const menuItemName = (item: HTMLElement): string => item.querySelector('.mat-mdc-menu-item-text')!.textContent!.trim();

  const writeFromMenu = async (row: number, reportKey: string): Promise<void> => {
    rowButton(row, 'report').click();
    await settle();
    menuItems()
      .find((item) => item.textContent!.includes(reportKey))!
      .click();
    fixture.detectChanges();
  };

  const text = (selector: string): string | null => {
    const element: HTMLElement | null = fixture.nativeElement.querySelector(selector);

    return element === null ? null : element.textContent!.trim();
  };

  const snackbarMessages = (): SnackbarMessage[] => snackbar.show.calls.allArgs().map(([message]) => message);

  const dialogData = (): ConfirmDialogData => dialogOpen.calls.mostRecent().args[1].data as ConfirmDialogData;

  beforeEach(async () => {
    listed = signal<readonly Student[]>([]);

    service = {
      students: listed,
      // Kept real. The component pre-validates before writing, and a fake that
      // always agreed would hide exactly that check. `validate` reads nothing
      // off `this`, so borrowing it off the prototype is safe.
      validate: StudentsService.prototype.validate,
      // Default false: every spec below that does not say otherwise is exercising
      // a first visit, where the roster does have to be read.
      hasFreshRoster: jasmine.createSpy('hasFreshRoster').and.returnValue(false),
      load: jasmine.createSpy('load').and.callFake(async () => ok(listed())),
      create: jasmine.createSpy('create').and.callFake(async (draft: StudentDraft) => {
        const created: Student = { id: 'generated-id', identity: draft.identity, createdAt: null };

        listed.set([...listed(), created]);

        return ok(created);
      }),
      update: jasmine.createSpy('update').and.callFake(async (id: string, draft: StudentDraft) => {
        const updated: Student = { id, identity: draft.identity, createdAt: null };

        listed.set(listed().map((entry: Student) => (entry.id === id ? updated : entry)));

        return ok(updated);
      }),
      remove: jasmine.createSpy('remove').and.callFake(async (id: string) => {
        listed.set(listed().filter((entry: Student) => entry.id !== id));

        return ok(undefined);
      }),
    };

    snackbar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);
    isDesktop = signal(true);

    await TestBed.configureTestingModule({
      imports: [StudentRosterComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: StudentsService, useValue: service },
        { provide: SnackbarService, useValue: snackbar },
        { provide: LayoutService, useValue: { isDesktop, isPhone: signal(false) } },
      ],
    }).compileComponents();

    dialogOpen = spyOn(TestBed.inject(MatDialog), 'open').and.returnValue(dialogClosingWith(true));
    navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
  });

  describe('the row actions from 1024 px', () => {
    beforeEach(async () => {
      listed.set([student('a', { studentName: 'Anna Nowak', sex: Sex.FEMALE })]);
      await render();
    });

    const tooltips = (): MatTooltip[] =>
      fixture.debugElement
        .queryAll(By.directive(MatTooltip))
        .map((element) => element.injector.get(MatTooltip));

    it('name each icon in a tooltip, and leave the student to the accessible name', () => {
      expect(tooltips().map((tooltip) => tooltip.message)).toEqual([
        'students.writeReport',
        'students.editTitle',
        'students.deleteTitle',
      ]);
      expect(tooltips().some((tooltip) => tooltip.disabled)).toBeFalse();
      expect(rowButton(0, 'report').getAttribute('aria-label')).toBe('students.writeReportFor');
    });

    it('carry no native title next to the tooltip', () => {
      expect(rows()[0].querySelectorAll('[title]').length).toBe(0);
    });
  });

  describe('write a report', () => {
    const handoff = (): ReportStudentHandoffService => TestBed.inject(ReportStudentHandoffService);

    beforeEach(() => {
      listed.set([student('a', { studentName: 'Anna Nowak', sex: Sex.FEMALE })]);
    });

    it('asks for the report in a menu of all four, and hands nothing over yet', async () => {
      await render();

      expect(rowButton(0, 'report').getAttribute('aria-haspopup')).toBe('menu');

      rowButton(0, 'report').click();
      await settle();

      expect(menuItems().map(menuItemName)).toEqual(['semesterReport', 'endOfYearReport', 'cambridge', 'teddyEddieReport']);
      expect(document.querySelector('.mat-mdc-menu-panel')!.getAttribute('aria-label')).toBe('students.writeReport');
      // The icon's ligature is text: hidden, it stays out of the item's accessible name.
      expect(menuItems().every((item) => item.querySelector('mat-icon')!.getAttribute('aria-hidden') === 'true')).toBeTrue();
      expect(handoff().studentId()).toBeNull();
      expect(navigate).not.toHaveBeenCalled();
    });

    TabData.tabs.forEach(({ id, name }) => {
      it(`hands the student over to the chosen ${id} and opens the reports`, async () => {
        await render();

        await writeFromMenu(0, name);
        await settle();

        expect(handoff().studentId()).toBe('a');
        expect(handoff().reportId()).toBe(id);
        expect(navigate).toHaveBeenCalledWith('/');
      });
    });

    it('closes on Escape without writing a report', async () => {
      await render();

      rowButton(0, 'report').click();
      await settle();
      await escape(document.querySelector<HTMLElement>('.mat-mdc-menu-panel')!);

      expect(rowButton(0, 'report').getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(rowButton(0, 'report'));
      expect(handoff().studentId()).toBeNull();
      expect(navigate).not.toHaveBeenCalled();
    });

    it('leaves nothing waiting when the navigation is refused', async () => {
      navigate.and.resolveTo(false);
      await render();

      await writeFromMenu(0, 'cambridge');
      await settle();

      expect(handoff().studentId()).toBeNull();
    });

    it('keeps the student of a later click when an earlier navigation is superseded', async () => {
      listed.set([student('a', { studentName: 'Anna Nowak' }), student('b', { studentName: 'Jan Kowalski' })]);
      let supersede: (ok: boolean) => void = () => undefined;
      navigate.and.returnValues(new Promise<boolean>((resolve) => (supersede = resolve)), Promise.resolve(true));
      await render();

      await writeFromMenu(0, 'cambridge');
      await settle();
      await writeFromMenu(1, 'cambridge');
      supersede(false);
      await settle();

      expect(handoff().studentId()).toBe('b');
    });

    it('keeps the report of a later choice for the same student', async () => {
      let supersede: (ok: boolean) => void = () => undefined;
      navigate.and.returnValues(new Promise<boolean>((resolve) => (supersede = resolve)), Promise.resolve(true));
      await render();

      await writeFromMenu(0, 'cambridge');
      await settle();
      await writeFromMenu(0, 'teddyEddieReport');
      supersede(false);
      await settle();

      expect(handoff().studentId()).toBe('a');
      expect(handoff().reportId()).toBe('teddy-eddie-report');
    });
  });

  describe('the list', () => {
    it('explains an empty list instead of leaving a blank area', async () => {
      await render();

      expect(text('.note')).toBe('students.empty');
      expect(rows()).toEqual([]);
    });

    it('renders what the service holds, in the order it holds it', async () => {
      listed.set([student('a', { studentName: 'Anna Nowak' }), student('b', { studentName: 'Jan Kowalski' })]);

      await render();

      expect(listedNames()).toEqual(['Anna Nowak', 'Jan Kowalski']);
    });

    it('renders the optional fields a student carries', async () => {
      listed.set([
        student('a', { studentName: 'Anna Nowak', name: 'Ania', sex: Sex.FEMALE, class: 'Klasa 5 szkoły podstawowej' }),
      ]);

      await render();

      const details: string = rows()[0].querySelector('.details')!.textContent!;

      expect(details).toContain('Ania');
      expect(details).toContain('female');
      // The stored value is the Polish label; the row renders its translate key
      // so the English roster is not half-Polish.
      expect(details).toContain('grade5PrimarySchool');
    });

    it('reports a failed load inline with a retry, not in a snackbar', async () => {
      service.load.and.resolveTo(failed('offline'));

      await render();

      // A snackbar disappears; the area it was explaining stays empty.
      expect(text('.failure')).toContain('students.errors.offline');
      expect(snackbar.show).not.toHaveBeenCalled();
    });

    it('loads the list again when the retry is pressed', async () => {
      service.load.and.resolveTo(failed('offline'));

      await render();

      listed.set([student('a', { studentName: 'Anna Nowak' })]);
      service.load.and.callFake(async () => ok(listed()));

      (fixture.nativeElement.querySelector('.failure button') as HTMLButtonElement).click();
      await settle();

      expect(fixture.nativeElement.querySelector('.failure')).toBeNull();
      expect(listedNames()).toEqual(['Anna Nowak']);
    });

    it('does not re-read the roster when the service already holds this teacher’s list', async () => {
      // Coming back from the reports re-creates the component; the cached list
      // did not go anywhere, so a read here buys nothing.
      service.hasFreshRoster.and.returnValue(true);
      listed.set([student('a', { studentName: 'Anna Nowak' })]);

      await render();

      expect(service.load).not.toHaveBeenCalled();
      expect(listedNames()).toEqual(['Anna Nowak']);
    });

    it('still reads the roster when the cache belongs to nobody yet', async () => {
      service.hasFreshRoster.and.returnValue(false);

      await render();

      expect(service.load).toHaveBeenCalledTimes(1);
    });

    it('recovers the list when a student is added while the load has failed', async () => {
      service.load.and.resolveTo(failed('offline'));

      await render();

      // Adding stays available next to the failure block, so the teacher can
      // save into a roster that is not being displayed.
      expect(text('.failure')).toContain('students.errors.offline');

      service.load.and.callFake(async () => ok(listed()));

      await openAdd();
      type('studentName', 'Jan Kowalski');
      await chooseSex(Sex.MALE);
      submit();
      await settle();

      expect(service.create).toHaveBeenCalled();
      expect(fixture.nativeElement.querySelector('.failure')).toBeNull();
      expect(listedNames()).toEqual(['Jan Kowalski']);
    });

    it('does not spend a second list read when the save follows a good load', async () => {
      await render();

      expect(service.load).toHaveBeenCalledTimes(1);

      await openAdd();
      type('studentName', 'Jan Kowalski');
      await chooseSex(Sex.MALE);
      submit();
      await settle();

      // The service appends to its own cache; reloading here would cost a read
      // against the Spark budget for a list that is already correct.
      expect(service.load).toHaveBeenCalledTimes(1);
    });
  });

  describe('add', () => {
    it('never reaches the store with a student that has no name', async () => {
      await render();

      await openAdd();
      type('studentName', '   ');
      await chooseSex(Sex.MALE);
      submit();
      await settle();

      expect(service.create).not.toHaveBeenCalled();
      expect(text('.student-form-error')).toBe('students.errors.nameRequired');
    });

    it('never reaches the store with a student that has no sex', async () => {
      await render();

      await openAdd();
      type('studentName', 'Jan Kowalski');
      submit();
      await settle();

      expect(service.create).not.toHaveBeenCalled();
      expect(text('.student-form-error')).toBe('students.errors.sexRequired');
    });

    it('drops the rejection message as soon as the teacher fixes the field', async () => {
      await render();

      await openAdd();
      await chooseSex(Sex.MALE);
      submit();
      await settle();

      expect(text('.student-form-error')).toBe('students.errors.nameRequired');

      type('studentName', 'Jan Kowalski');
      await settle();

      // A message that outlives its cause reads as a second, different refusal.
      expect(fixture.nativeElement.querySelector('.student-form-error')).toBeNull();
    });

    it('adds the student, closes the form and leaves it blank', async () => {
      await render();

      await openAdd();
      type('studentName', 'Jan Kowalski');
      type('name', 'Jaś');
      await chooseSex(Sex.MALE);
      await chooseClass('grade5PrimarySchool');
      submit();
      await settle();

      expect(service.create).toHaveBeenCalledWith({
        identity: {
          studentName: 'Jan Kowalski',
          name: 'Jaś',
          sex: Sex.MALE,
          class: 'Klasa 5 szkoły podstawowej',
        },
      });
      expect(snackbarMessages()).toEqual([{ type: 'success', title: 'students.saved' }]);
      expect(panel()).toBeNull();
      expect(listedNames()).toEqual(['Jan Kowalski']);

      await openAdd();

      expect(field('studentName').value).toBe('');
      expect(field('name').value).toBe('');
    });

    it('reports a rejected add in the snackbar and keeps what was typed', async () => {
      service.create.and.resolveTo(failed('permission-denied'));

      await render();

      await openAdd();
      type('studentName', 'Jan Kowalski');
      await chooseSex(Sex.MALE);
      submit();
      await settle();

      expect(snackbarMessages()).toEqual([
        {
          type: 'error',
          title: 'snackbar.noStudentsAccess.title',
          description: 'snackbar.noStudentsAccess.description',
        },
      ]);
      expect(field('studentName').value).toBe('Jan Kowalski');
    });
  });

  describe('edit', () => {
    it('patches the form and switches the button from add to save', async () => {
      listed.set([student('a', { studentName: 'Anna Nowak', name: 'Ania', sex: Sex.FEMALE })]);

      await render();
      await openAdd();

      expect(submitLabel()).toContain('students.add');

      rowButton(0, 'edit').click();
      await settle();

      expect(field('studentName').value).toBe('Anna Nowak');
      expect(field('name').value).toBe('Ania');
      expect(submitLabel()).toContain('students.saveChanges');
    });

    it('updates that student rather than adding a second one', async () => {
      listed.set([student('a', { studentName: 'Anna Nowak', sex: Sex.FEMALE })]);

      await render();

      rowButton(0, 'edit').click();
      await settle();

      type('studentName', 'Anna Nowak-Kowalska');
      submit();
      await settle();

      expect(service.create).not.toHaveBeenCalled();
      expect(service.update).toHaveBeenCalledWith('a', {
        identity: { studentName: 'Anna Nowak-Kowalska', name: '', sex: Sex.FEMALE, class: null },
      });
      expect(snackbarMessages()).toEqual([{ type: 'success', title: 'students.updated' }]);
      expect(listedNames()).toEqual(['Anna Nowak-Kowalska']);
      expect(panel()).toBeNull();
    });

    it('closes on cancel and opens blank for the next add without writing anything', async () => {
      listed.set([student('a', { studentName: 'Anna Nowak', sex: Sex.FEMALE })]);

      await render();

      rowButton(0, 'edit').click();
      await settle();

      (fixture.nativeElement.querySelector('.cancel button') as HTMLButtonElement).click();
      await settle();

      expect(service.update).not.toHaveBeenCalled();
      expect(panel()).toBeNull();

      await openAdd();

      expect(field('studentName').value).toBe('');
      expect(submitLabel()).toContain('students.add');
    });
  });

  describe('delete', () => {
    it('deletes only after the prompt is confirmed', async () => {
      listed.set([student('a', { studentName: 'Anna Nowak' }), student('b', { studentName: 'Jan Kowalski' })]);

      await render();

      rowButton(0, 'delete').click();
      await settle();

      expect(dialogData().confirmVariant).toBe('danger');
      expect(dialogData().messageParams).toEqual({ name: 'Anna Nowak' });
      expect(service.remove).toHaveBeenCalledWith('a');
      expect(snackbarMessages()).toEqual([{ type: 'success', title: 'students.deleted' }]);
      expect(listedNames()).toEqual(['Jan Kowalski']);
    });

    it('keeps the student when the prompt is cancelled', async () => {
      dialogOpen.and.returnValue(dialogClosingWith(false));
      listed.set([student('a', { studentName: 'Anna Nowak' })]);

      await render();

      rowButton(0, 'delete').click();
      await settle();

      expect(service.remove).not.toHaveBeenCalled();
      expect(listedNames()).toEqual(['Anna Nowak']);
    });

    it('keeps the student when the prompt is dismissed rather than answered', async () => {
      // Escape and a backdrop click both close with `undefined`.
      dialogOpen.and.returnValue(dialogClosingWith(undefined));
      listed.set([student('a', { studentName: 'Anna Nowak' })]);

      await render();

      rowButton(0, 'delete').click();
      await settle();

      expect(service.remove).not.toHaveBeenCalled();
      expect(listedNames()).toEqual(['Anna Nowak']);
    });

    it('closes the form when the student being edited is deleted', async () => {
      // Otherwise the form still points at a document that no longer exists and
      // the next save is an update against nothing.
      listed.set([student('a', { studentName: 'Anna Nowak', sex: Sex.FEMALE })]);

      await render();

      rowButton(0, 'edit').click();
      await settle();

      rowButton(0, 'delete').click();
      await settle();

      expect(service.remove).toHaveBeenCalledWith('a');
      expect(panel()).toBeNull();
    });

    it('reports a rejected delete and keeps the row', async () => {
      service.remove.and.resolveTo(failed('offline'));
      listed.set([student('a', { studentName: 'Anna Nowak' })]);

      await render();

      rowButton(0, 'delete').click();
      await settle();

      expect(snackbarMessages()).toEqual([
        { type: 'error', title: 'snackbar.offline.title', description: 'snackbar.offline.description' },
      ]);
      expect(listedNames()).toEqual(['Anna Nowak']);
    });
  });

  describe('search and class chips', () => {
    const CLASS_4 = 'Klasa 4 szkoły podstawowej';
    const CLASS_5 = 'Klasa 5 szkoły podstawowej';

    beforeEach(() => {
      listed.set([
        student('a', { studentName: 'Anna Nowak', class: CLASS_5 }),
        student('b', { studentName: 'Łucja Wójcik', class: CLASS_4 }),
        student('c', { studentName: 'Piotr Zych', class: CLASS_5 }),
      ]);
    });

    it('counts the whole roster next to the heading, whatever the filter', async () => {
      await render();
      search('lucja');

      expect(text('.count')).toBe('3');
      expect(listedNames()).toEqual(['Łucja Wójcik']);
    });

    it('offers "all" and only the classes on the roster, with counts', async () => {
      await render();

      expect(chipTexts()).toEqual(['students.allClasses 3', 'grade4PrimarySchool 1', 'grade5PrimarySchool 2']);
      expect(pressedChip()).toBe('students.allClasses 3');
    });

    it('narrows the list to the chosen class and back', async () => {
      await render();

      chips()[2].click();
      await settle();

      expect(listedNames()).toEqual(['Anna Nowak', 'Piotr Zych']);
      expect(pressedChip()).toBe('grade5PrimarySchool 2');

      chips()[0].click();
      await settle();

      expect(listedNames().length).toBe(3);
    });

    it('says "no matches" without pretending the roster is empty', async () => {
      await render();
      search('nobody');

      expect(text('.no-matches')).toBe('students.noMatches');
      expect(text('.note')).toBeNull();
      // The filters stay, or there would be no way back.
      expect(query('app-student-filters')).not.toBeNull();
    });

    it('falls back to "all" when the last student of the chosen class goes', async () => {
      await render();

      chips()[1].click();
      await settle();

      rowButton(0, 'delete').click();
      await settle();

      expect(pressedChip()).toBe('students.allClasses 2');
      expect(listedNames()).toEqual(['Anna Nowak', 'Piotr Zych']);
    });

    it('shows a new student that the current filter would hide', async () => {
      await render();
      search('anna');

      await openAdd();
      type('studentName', 'Jan Kowalski');
      await chooseSex(Sex.MALE);
      submit();
      await settle();

      expect(query<HTMLInputElement>('.search-input')!.value).toBe('');
      expect(listedNames()).toContain('Jan Kowalski');
    });

    it('keeps the filter after an edit', async () => {
      await render();
      search('anna');

      rowButton(0, 'edit').click();
      await settle();
      type('studentName', 'Hanna Nowak');
      submit();
      await settle();

      expect(query<HTMLInputElement>('.search-input')!.value).toBe('anna');
    });
  });

  describe('the form panel', () => {
    beforeEach(() => listed.set([student('a', { studentName: 'Anna Nowak', sex: Sex.FEMALE })]));

    it('is closed until asked for and starts in its first field', async () => {
      await render();
      expect(panel()).toBeNull();

      await openAdd();

      expect(document.activeElement).toBe(field('studentName'));
    });

    it('closes on Escape and gives the focus back', async () => {
      await render();

      const edit: HTMLButtonElement = rowButton(0, 'edit');
      edit.focus();
      edit.click();
      await settle();

      await escape(field('studentName'));

      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(edit);
    });

    it('stays open when Escape only closes the class list', async () => {
      await render();
      await openAdd();
      await click('.mat-mdc-select-trigger');

      await escape(query('mat-select')!);

      expect(document.querySelector('mat-option')).toBeNull();
      expect(panel()).not.toBeNull();
    });

    it('stays open when Escape clears the search', async () => {
      await render();
      await openAdd();
      search('anna');

      await escape(query('.search-input')!);

      expect(query<HTMLInputElement>('.search-input')!.value).toBe('');
      expect(panel()).not.toBeNull();
    });

    it('cannot be closed or switched to another student during a save', async () => {
      let release!: (result: StudentsResult<Student>) => void;
      service.create.and.returnValue(new Promise((resolve) => (release = resolve)));

      await render();
      await openAdd();
      type('studentName', 'Jan Kowalski');
      await chooseSex(Sex.MALE);
      submit();
      submit();
      fixture.detectChanges();

      await escape(field('studentName'));

      expect(panel()).not.toBeNull();
      expect(rowButton(0, 'edit').disabled).toBeTrue();
      expect(rowButton(0, 'delete').disabled).toBeTrue();
      expect(query<HTMLButtonElement>('.add button')!.disabled).toBeTrue();
      expect(service.create).toHaveBeenCalledTimes(1);

      release(failed('offline'));
      await settle();

      expect(rowButton(0, 'edit').disabled).toBeFalse();
    });

    it('is a region next to the list on desktop and a modal dialog below', async () => {
      await render();
      await openAdd();

      const form: HTMLElement = query('app-student-panel form')!;
      expect(form.getAttribute('role')).toBe('region');

      isDesktop.set(false);
      fixture.detectChanges();

      expect(form.getAttribute('role')).toBe('dialog');
      expect(form.getAttribute('aria-modal')).toBe('true');
    });
  });

  describe('the actions below 1024 px', () => {
    let sheetOpen: jasmine.Spy;

    const closeSheetWith = (action: StudentAction | undefined): void => {
      sheetOpen.and.returnValue({ afterDismissed: () => of(action) } as MatBottomSheetRef<
        StudentActionsSheetComponent,
        StudentAction
      >);
    };

    beforeEach(async () => {
      isDesktop.set(false);
      listed.set([student('a', { studentName: 'Anna Nowak', sex: Sex.FEMALE })]);
      sheetOpen = spyOn(TestBed.inject(MatBottomSheet), 'open');

      await render();
    });

    it('replaces the row buttons with one that opens the sheet for that student', async () => {
      closeSheetWith(undefined);

      expect(rowButton(0, 'edit')).toBeNull();

      rowButton(0, 'more').click();
      await settle();

      expect(sheetOpen.calls.mostRecent().args[1].data).toEqual(listed()[0]);
      expect(panel()).toBeNull();
      expect(dialogOpen).not.toHaveBeenCalled();
    });

    it('explains the icon-only button with a tooltip', () => {
      const tooltip: MatTooltip = fixture.debugElement.query(By.directive(MatTooltip)).injector.get(MatTooltip);

      expect(tooltip.message).toBe('students.moreActions');
      expect(rowButton(0, 'more').hasAttribute('title')).toBeFalse();
    });

    it('opens the form on edit', async () => {
      closeSheetWith('edit');

      rowButton(0, 'more').click();
      await settle();

      expect(field('studentName').value).toBe('Anna Nowak');
    });

    describe('write a report', () => {
      const chooseInSheet = async (report: Tab | undefined): Promise<void> => {
        sheetOpen.and.returnValues(
          { afterDismissed: () => of('report') } as unknown as MatBottomSheetRef,
          { afterDismissed: () => of(report) } as unknown as MatBottomSheetRef
        );

        rowButton(0, 'more').click();
        await settle();
      };

      it('asks for the report in the type sheet, named after the student, and hands the choice over', async () => {
        const instant: jasmine.Spy = spyOn(TestBed.inject(TranslateService), 'instant').and.callThrough();

        await chooseInSheet(TabData.tabs[2]);

        const [component, config] = sheetOpen.calls.mostRecent().args;

        expect(component).toBe(ReportTypeSheetComponent);
        expect(config).toEqual({ data: { activeTabId: null }, ariaLabel: 'students.writeReportFor' });
        expect(instant).toHaveBeenCalledWith('students.writeReportFor', { name: 'Anna Nowak' });
        expect(TestBed.inject(ReportStudentHandoffService).studentId()).toBe('a');
        expect(TestBed.inject(ReportStudentHandoffService).reportId()).toBe(TabData.tabs[2].id);
        expect(navigate).toHaveBeenCalledWith('/');
      });

      it('writes nothing when the type sheet closes without a choice', async () => {
        await chooseInSheet(undefined);

        expect(TestBed.inject(ReportStudentHandoffService).studentId()).toBeNull();
        expect(navigate).not.toHaveBeenCalled();
      });
    });

    it('asks before a delete, as on desktop', async () => {
      closeSheetWith('delete');

      rowButton(0, 'more').click();
      await settle();

      expect(dialogOpen).toHaveBeenCalled();
      expect(service.remove).toHaveBeenCalledWith('a');
    });
  });
});
