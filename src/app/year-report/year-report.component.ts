import {
  Component,
  OnInit,
  ChangeDetectionStrategy,
  computed,
  DestroyRef,
  inject,
  Signal,
  signal,
  WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
// @ts-expect-error pdfMake
import pdfMake from 'pdfmake/build/pdfmake';
// @ts-expect-error pdfFont
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { classes, teachers, books, courses } from '../shared/select-values';
import { Marks, marks } from '../shared/marks';
import { baner } from '../shared/baner-base64';
import {
  certificationPurpose,
  classesInSchool,
  languageLevels,
  schoolExam,
} from '../shared/development-path';
import { schoolYearsFrom, shortSchoolYear } from '../helper/school-year/school-years';
import { TODAY } from '../shared/today';
import { DevelopmentPathInSchool } from '../model/development-path-in-school';
import {
  certificationPurposeOnThisYear,
  examsRecommendationsInTable,
  markEvaluations,
  parentDecisionValues,
  readinessToContinueOnNextLevelOptions,
  recommendationsInNextYear,
} from '../shared/year-report/year-report-static-data';
import { TranslatePipe } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { InputTextComponent } from '../shared/components/form/input-text/input-text.component';
import { SelectComponent } from '../shared/components/form/select/select.component';
import { DateComponent } from '../shared/components/form/date/date.component';
import { TextareaComponent } from '../shared/components/form/textarea/textarea.component';
import { ButtonComponent } from '../shared/components/button/button.component';
import { SelectOptions } from '../shared/components/form/select/select-options';
import { ChoiceCardOption, ChoiceCardsComponent } from '../shared/components/form/choice-cards/choice-cards.component';
import { ChipsComponent } from '../shared/components/form/chips/chips.component';
import { ReportSectionComponent } from '../shared/components/form/report-section/report-section.component';
import { ReportContextComponent } from '../shared/components/form/report-context/report-context.component';
import { StudentPickerComponent } from '../students/student-picker/student-picker.component';
import {
  BOOK_CARD_LIST,
  BOOK_CARD_TITLE,
  BOOK_CARDS,
  BOOK_FROM_LIST,
  bookMaterialValue,
  OWN_BOOK_TITLE,
  toBookCard,
} from '../shared/report-book-choice';
import { StudentIdentity } from '../model/student.interface';
import { STUDENT_IDENTITY_DEFAULTS } from '../students/student-domain';
import { TemplateFieldOf, YearTemplateFields } from '../model/report-template.interface';
import { YEAR_TEMPLATE_DEFAULTS, YEAR_TEMPLATE_DOMAIN } from '../templates/template-domain';
import { TemplatePanelComponent } from '../templates/template-panel/template-panel.component';
import { ReportDate } from '../helper/report-date/report-date';
import { toCalendarDate, toControlDate } from '../helper/templates/calendar-date';
import { merge } from 'rxjs';
import {
  MATERIAL_ALL,
  MATERIAL_CARDS,
  MATERIAL_FIRST_HALF,
  MATERIAL_OWN_TEXT,
  toMaterialChoice,
  toMaterialFlags,
} from '../shared/report-material-choice';
import { PdfDownload, PdfDownloadService } from '../shell/pdf-download.service';
import { PdfPreviewService } from '../shell/pdf-preview.service';
import { LayoutService } from '../shared/services/layout.service';

pdfMake.vfs = pdfFonts.vfs;

/** The card label a collapsed "Basic information" shows; own text shows the text itself. */
const MATERIAL_SUMMARY_KEYS: Record<string, string> = {
  [MATERIAL_FIRST_HALF]: 'firstHalfOfMaterial',
  [MATERIAL_ALL]: 'allMaterial',
};

/** The pieces of a collapsed section's summary, joined; empty pieces are left out. */
const joinSummary = (parts: (string | null | undefined)[]): string =>
  parts.filter((part: string | null | undefined): part is string => !!part && part.trim() !== '').join(' · ');

/**
 * The `date` control as a native `Date`: a `Moment` in the browser (the app's moment adapter), a
 * `Date` under Karma (the specs' native adapter). `Moment` is duck-typed, as in the semester form.
 */
const toNativeDate = (value: unknown): Date | null => {
  if (value instanceof Date) {
    return value;
  }

  if (typeof value === 'object' && value !== null && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }

  return null;
};

/** One row of the "Grades" section: a select or a text field, and its "skip in the report" toggle. */
interface GradeRow {
  labelKey: string;
  controlName: string;
  deleteControlName: string;
  options: { label: string; value: string }[] | null;
}

@Component({
  selector: 'app-year-report',
  templateUrl: './year-report.component.html',
  styleUrls: ['./year-report.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    MatIcon,
    MatSlideToggle,
    InputTextComponent,
    SelectComponent,
    DateComponent,
    TextareaComponent,
    ButtonComponent,
    ChipsComponent,
    ChoiceCardsComponent,
    ReportSectionComponent,
    ReportContextComponent,
    StudentPickerComponent,
    TemplatePanelComponent,
  ],
})
export class YearReportComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly pdfPreview = inject(PdfPreviewService);
  private readonly pdfDownload = inject(PdfDownloadService);

  /** On a phone the round button in the row with the report's name replaces this report's own. */
  protected readonly isPhone: Signal<boolean> = inject(LayoutService).isPhone;

  title = 'britannia-reports';

  public form!: FormGroup;

  /** Today's date for an empty report date, in the form and in the PDF. */
  private readonly reportDate = new ReportDate(inject(TODAY));

  public classes: { label: string; value: string }[] = classes;
  public readonly teachers: string[] = teachers;
  public readonly books: string[] = books;
  public readonly courses: string[] = courses;
  public readonly marks: Marks[] = marks;

  /**
   * The path's school years, the first one being the year the report is written in. Read once, when
   * the form opens; as many as the classes a path can run through.
   */
  public schoolYears: string[] = schoolYearsFrom(inject(TODAY)(), classesInSchool.length);
  public languageLevels: string[] = languageLevels;
  public classesInSchool: string[] = classesInSchool;
  public certificationPurpose: string[] = certificationPurpose;
  public schoolExam: string[] = schoolExam;

  public parentDecisionValues: { label: string; value: string }[] = parentDecisionValues;
  public certificationPurposeOnThisYear: { label: string; value: string }[] = certificationPurposeOnThisYear;
  public markEvaluations: { label: string; value: string }[] = markEvaluations;
  public recommendationsInNextYear: { label: string; value: string }[] = recommendationsInNextYear;
  public readinessToContinueOnNextLevelOptions: { label: string; value: string }[] =
    readinessToContinueOnNextLevelOptions;

  public readonly examsRecommendations: { label: string; value: string }[] = examsRecommendationsInTable;

  public isCheckedBook = false;
  public isCheckedOwnTitle = false;

  public indexClass = 0;

  /**
   * The class control holds the whole `{ label, value }` object — the PDF builder reads
   * `form.value.class.value`, and `year-report.fixture.ts` records that. `app-select` binds
   * `item.value`, so the option's value here is the object itself, not its `value` field.
   */
  protected readonly classOptions: SelectOptions<{ label: string; value: string }>[] = classes.map((classItem) => ({
    label: classItem.label,
    value: classItem,
  }));

  /**
   * The seven rows of the "Grades" section (the PDF's detail table). They differ only in their label,
   * their control, and whether that control is a select or a free-text input.
   *
   * Control names are quoted from the form model and must stay in step with it — the contract spec in
   * `year-report.component.spec.ts` is what holds that.
   */
  protected readonly detailRows: GradeRow[] = [
    {
      labelKey: 'endOfYearEvaluation',
      controlName: 'eofEvaluation',
      deleteControlName: 'eofEvaluationDelete',
      options: markEvaluations,
    },
    {
      labelKey: 'frequency',
      controlName: 'frequency',
      deleteControlName: 'frequencyDelete',
      options: null,
    },
    {
      labelKey: 'degreeOfCourseMaterialMastery',
      controlName: 'certificationPurposeOnThisYear',
      deleteControlName: 'certificationPurposeOnThisYearDelete',
      options: certificationPurposeOnThisYear,
    },
    {
      labelKey: 'readinessToContinueOnNextLevel',
      controlName: 'readinessToContinueOnNextLevel',
      deleteControlName: 'readinessToContinueOnNextLevelDelete',
      options: readinessToContinueOnNextLevelOptions,
    },
    {
      labelKey: 'cambridgeExamRecommendedAfterCurrentYear',
      controlName: 'examRecommendationInTable',
      deleteControlName: 'examRecommendationInTableDelete',
      options: examsRecommendationsInTable,
    },
    {
      labelKey: 'parentDecisionOnCambridgeExam',
      controlName: 'parentDecision',
      deleteControlName: 'parentDecisionDelete',
      options: parentDecisionValues,
    },
    {
      labelKey: 'predictedExamPathNextYear',
      controlName: 'recommendationInNextYear',
      deleteControlName: 'recommendationInNextYearInTableDelete',
      options: recommendationsInNextYear,
    },
  ];

  private readonly identityFields: WritableSignal<StudentIdentity> = signal<StudentIdentity>({
    ...STUDENT_IDENTITY_DEFAULTS,
  });

  /**
   * What `app-student-picker` reads as `currentIdentity`, kept current from `form.valueChanges`.
   * A signal because `currentIdentity` is a signal input: a fresh object on every change-detection
   * pass would leave it permanently dirty.
   */
  public readonly studentIdentity: Signal<StudentIdentity> = this.identityFields.asReadonly();

  private readonly domainFields: WritableSignal<YearTemplateFields> = signal<YearTemplateFields>({
    ...YEAR_TEMPLATE_DEFAULTS,
  });

  /**
   * What `app-template-panel` reads as `currentFields` — the left-hand side of the FR-011 diff, kept
   * current from `form.valueChanges`. A signal for the reason `studentIdentity` is one.
   */
  public readonly templateFields: Signal<YearTemplateFields> = this.domainFields.asReadonly();

  /** The template the report follows, as the panel names it; shown in the collapsed context line. */
  protected readonly appliedTemplateName: WritableSignal<string> = signal('');

  /** The three book cards, in the old radio order (`shared/report-book-choice.ts`). */
  protected readonly bookCards: ChoiceCardOption[] = BOOK_CARDS;

  /**
   * The chosen book card. Outside `form`: `app-choice-cards` holds a `string | null`, and the
   * own-materials choice has to leave `ownEducationMaterial` at the radio's `null`, so the cards
   * cannot bind the control. Kept in step with it by `ngOnInit`.
   */
  protected readonly bookChoice: FormControl<string | null> = new FormControl<string | null>(null);

  /** The material cards; the labels are translate keys. */
  protected readonly materialOptions: ChoiceCardOption[] = MATERIAL_CARDS;

  /**
   * The chosen material option. Outside `form`, like `bookChoice`: one set of cards stands for two
   * boolean controls. Kept in step with them by `ngOnInit`.
   */
  protected readonly materialChoice: FormControl<string | null> = new FormControl<string | null>(
    MATERIAL_OWN_TEXT
  );

  /** `form.value`, kept current from `form.valueChanges`; the section summaries read it. */
  private readonly formValue: WritableSignal<Record<string, any>> = signal<Record<string, any>>({});

  /**
   * What each collapsed section says. Translate keys stay keys here and go through the `translate`
   * pipe in the template, so a language switch updates them.
   */
  protected readonly contextSummary = computed(() => {
    const value: Record<string, any> = this.formValue();

    return {
      studentName: (value['studentName'] as string | null) ?? '',
      classKey: (value['class'] as { label: string } | null)?.label ?? '',
    };
  });

  protected readonly basicSummary = computed(() => {
    const value: Record<string, any> = this.formValue();
    const date: Date | null = toNativeDate(value['date']);
    const material: string = toMaterialChoice(value['allMaterialCompleted'], value['halfMaterialCompleted']);

    return {
      date: date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('pl-PL') : '',
      course: (value['course'] as string | null) ?? '',
      materialKey: MATERIAL_SUMMARY_KEYS[material] ?? '',
      materialText: material === MATERIAL_OWN_TEXT ? ((value['realizedMaterial'] as string | null) ?? '') : '',
    };
  });

  protected readonly gradesSummary = computed(() => {
    const value: Record<string, any> = this.formValue();

    return {
      evaluationKey:
        markEvaluations.find((item: { label: string; value: string }) => item.value === value['eofEvaluation'])
          ?.label ?? '',
      frequency: (value['frequency'] as string | null) ?? '',
    };
  });

  /** `null` while no class is chosen (there is no path yet), else how many years go into the PDF. */
  protected readonly pathYearsInReport: Signal<number | null> = computed(() => {
    const value: Record<string, any> = this.formValue();

    if (!value['class']) {
      return null;
    }

    return ((value['developmentLanguageSkillsArray'] as { shouldDeleteRow: boolean }[] | undefined) ?? []).filter(
      (row: { shouldDeleteRow: boolean }) => !row.shouldDeleteRow
    ).length;
  });

  protected readonly commentSummaryKey: Signal<string> = computed(() =>
    ((this.formValue()['additionalComment'] as string | null) ?? '').trim() !== ''
      ? 'yearForm.summary.commentAdded'
      : 'yearForm.summary.noComment'
  );

  protected readonly signatureSummary: Signal<string> = computed(
    () => (this.formValue()['signature'] as string | null) ?? ''
  );

  protected readonly joinSummary = joinSummary;

  /** What the live preview shows (S-18): the definition `generatePDF` downloads, for the current form. */
  private readonly previewDefinition: Signal<unknown> = computed(() => {
    this.formValue();

    return this.pdfDefinition(this.form);
  });

  /** "Generuj PDF" on a phone, in the row with the report's name. No required fields, so always enabled. */
  private readonly phoneDownload: Signal<PdfDownload | null> = signal<PdfDownload | null>({
    disabled: false,
    missingMessage: '',
    download: () => this.generatePDF(this.form),
  });

  protected readonly materialOwnText: string = MATERIAL_OWN_TEXT;

  /** The "*Ścieżki egzaminacyjne" explanation under the path; closed until the teacher opens it. */
  protected readonly examPathsOpen: WritableSignal<boolean> = signal(false);

  /**
   * Whether the identity fields (full name, class) under the context strip are on screen. Open on a
   * blank form and after a pick too (owner's decision 2026-12-14); only the toggle closes it.
   */
  protected readonly identityOpen: WritableSignal<boolean> = signal(true);

  protected toggleIdentity(): void {
    this.identityOpen.update((open: boolean) => !open);
  }

  private studentNameMissing(): boolean {
    return ((this.form.controls['studentName'].value as string | null) ?? '').trim() === '';
  }

  private readonly banerLogo: string = baner;

  ngOnInit(): void {
    this.form = this.createForm();
    this.identityFields.set(this.collectStudentIdentity());
    this.domainFields.set(this.collectTemplateFields());
    this.formValue.set(this.form.value);
    this.identityOpen.set(this.studentNameMissing());
    this.bookChoice.setValue(toBookCard(this.form.controls['ownEducationMaterial'].value), { emitEvent: false });
    this.syncMaterialChoice();

    this.pdfPreview.register(this.previewDefinition);
    this.destroyRef.onDestroy(() => this.pdfPreview.clear(this.previewDefinition));
    this.pdfDownload.register(this.phoneDownload);
    this.destroyRef.onDestroy(() => this.pdfDownload.clear(this.phoneDownload));

    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.identityFields.set(this.collectStudentIdentity());
      this.domainFields.set(this.collectTemplateFields());
      this.formValue.set(this.form.value);
    });

    this.form.controls['ownEducationMaterial'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((material: unknown) => this.bookChoice.setValue(toBookCard(material), { emitEvent: false }));

    merge(this.form.controls['allMaterialCompleted'].valueChanges, this.form.controls['halfMaterialCompleted'].valueChanges)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.syncMaterialChoice());

    this.materialChoice.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((choice: string | null) => this.onMaterialChoice(choice));
  }

  /**
   * Who the report is about, as the picker compares it (FR-024). This form shows only the full name
   * and the class, so `name` and `sex` are handed over at their defaults: `diffIdentity` never
   * reports a field still at its default, and a pick never writes them.
   *
   * `class` holds the whole `{ label, value }` option (the PDF reads `class.value`); the roster
   * stores the plain string, so only the string goes to the picker.
   */
  public collectStudentIdentity(): StudentIdentity {
    const value = this.form.getRawValue();

    return {
      studentName: (value.studentName as string | null) ?? STUDENT_IDENTITY_DEFAULTS.studentName,
      name: null,
      sex: null,
      class: (value.class as { value: string } | null)?.value ?? null,
    };
  }

  /**
   * Writes a picked student into `studentName` and `class` only (FR-024); `name`, `sex` and every
   * other control stay untouched.
   *
   * The class string becomes the matching `classes` option, or `null` when the roster holds none or
   * one this form does not know. The development path is rebuilt only when the class changed, so a
   * pick that keeps the class does not wipe a path the teacher already filled; no class clears it.
   */
  public applyStudentIdentity(identity: StudentIdentity): void {
    const previousClass: string | null = (this.form.controls['class'].value as { value: string } | null)?.value ?? null;
    const nextClass: { label: string; value: string } | null =
      this.classes.find((item: { label: string; value: string }) => item.value === identity.class) ?? null;

    this.form.controls['studentName'].setValue(identity.studentName);
    this.form.controls['class'].setValue(nextClass);

    if ((nextClass?.value ?? null) === previousClass) {
      return;
    }

    if (nextClass === null) {
      this.developmentLanguageSkillsArray.clear();
    } else {
      this.initClassesFromFirstSelectedClass(nextClass.value);
    }
  }

  /**
   * Reads the year-end template domain out of `form` (FR-021). Driven by `YEAR_TEMPLATE_DOMAIN`, so
   * no identity or assessment control is read at all.
   */
  public collectTemplateFields(): YearTemplateFields {
    const fields: Record<string, unknown> = { ...YEAR_TEMPLATE_DEFAULTS };

    for (const field of YEAR_TEMPLATE_DOMAIN) {
      fields[field] = this.toStoredTemplateValue(field, this.form.controls[field].value);
    }

    return fields as unknown as YearTemplateFields;
  }

  /**
   * Writes a template payload into `form` (FR-021): the ten domain controls through one
   * `patchValue`, so no identity, grade or path control is named. Writing `ownEducationMaterial` and
   * the two material flags moves the book and material cards through their own subscriptions; the
   * book-title fields, which render behind `isCheckedBook` / `isCheckedOwnTitle`, are synced last.
   */
  public applyTemplateFields(fields: YearTemplateFields): void {
    const patch: Record<string, unknown> = {};

    for (const field of YEAR_TEMPLATE_DOMAIN) {
      patch[field] = field === 'date' ? this.reportDate.orPrefill(toControlDate(fields.date)) : fields[field];
    }

    this.form.patchValue(patch);
    this.syncBookVisibility(fields);
  }

  /**
   * One domain value on its way out of `form`. `ownEducationMaterial` is stored verbatim (`'1'`,
   * `'2'`, `null` after a card choice, `false` untouched), because the PDF's book-title fallback reads
   * the mix; only `undefined`, which Firestore rejects, becomes the `true` the old radio meant.
   */
  private toStoredTemplateValue(field: TemplateFieldOf<'year'>, value: unknown): unknown {
    switch (field) {
      case 'date':
        return toCalendarDate(this.reportDate.chosen(value));
      case 'ownEducationMaterial':
        return value === undefined ? true : value;
      default:
        return value ?? YEAR_TEMPLATE_DEFAULTS[field];
    }
  }

  /**
   * `studentBookTitle` and `ownTitleStudentBook` render behind booleans outside `form`, so an apply
   * that fills one without raising its flag would print a title the teacher cannot see. A stored
   * title shows its field even when the book choice disagrees, as in the semester form: showing a
   * field is recoverable, printing a hidden value is not.
   */
  private syncBookVisibility(fields: YearTemplateFields): void {
    this.isCheckedBook = fields.studentBookTitle !== null || fields.ownEducationMaterial === BOOK_FROM_LIST;
    this.isCheckedOwnTitle = fields.ownTitleStudentBook !== null || fields.ownEducationMaterial === OWN_BOOK_TITLE;
  }

  /**
   * A book card choice, turned into what the radio group did: the same handler as the radio's
   * `change`, then the value the group's writeback left (`'1'`, `'2'` or `null`). Marked dirty
   * because the cards write a control outside `form`, and the unsaved-report prompt reads `dirty`.
   */
  protected onBookChoice(card: string): void {
    const material = this.form.controls['ownEducationMaterial'];

    switch (card) {
      case BOOK_CARD_LIST:
        this.onCheckboxChangeBook();
        break;
      case BOOK_CARD_TITLE:
        this.onCheckboxChangeOwnTitle();
        break;
      default:
        this.onCheckboxChangeOwnMaterialEducation();
    }

    material.setValue(bookMaterialValue(card));
    material.markAsDirty();
  }

  /** A material card choice, written into the two checkbox controls the PDF reads. */
  private onMaterialChoice(choice: string | null): void {
    this.form.patchValue(toMaterialFlags(choice));
    this.form.controls['allMaterialCompleted'].markAsDirty();
    this.form.controls['halfMaterialCompleted'].markAsDirty();
  }

  private syncMaterialChoice(): void {
    this.materialChoice.setValue(
      toMaterialChoice(this.form.controls['allMaterialCompleted'].value, this.form.controls['halfMaterialCompleted'].value),
      { emitEvent: false }
    );
  }

  public initClassesFromFirstSelectedClass(classValue: string): void {
    const newClasses: { label: string; value: string }[] = this.classes.slice(0, -1);

    this.indexClass = newClasses.findIndex((r: { label: string; value: string }) => {
      return r.value === classValue;
    });

    const shortClassesInSchool: string[] = this.classesInSchool.slice(this.indexClass, this.classesInSchool.length);

    const clearFormArray = (formArray: FormArray) => {
      while (formArray.length !== 0) {
        formArray.removeAt(0);
      }
    };

    clearFormArray(this.form.get('developmentLanguageSkillsArray') as FormArray);

    for (let i = 0; i < shortClassesInSchool.length; i++) {
      (this.form.get('developmentLanguageSkillsArray') as FormArray).push(
        new FormGroup({
          schoolYear: new FormControl({
            value: this.schoolYears[i],
            disabled: true,
          }),
          classInSchool: new FormControl({
            value: shortClassesInSchool[i],
            disabled: true,
          }),
          courseLevel: new FormControl(null),
          schoolExam: new FormControl({
            value: this.addSchoolExam(shortClassesInSchool[i]),
            disabled: this.setDisabledInSchoolExam(shortClassesInSchool[i]),
          }),
          certificationPurpose: new FormControl(null),
          shouldDeleteRow: new FormControl(false),
        })
      );
    }
  }

  private addSchoolExam(shortClassesInSchool: string): string | null {
    switch (shortClassesInSchool) {
      case 'Klasa 8 SP':
        return 'egzamin 8-klasisty';
      default:
        return null;
    }
  }

  private setDisabledInSchoolExam(shortClassesInSchool: string): boolean {
    return !(shortClassesInSchool === 'Klasa IV LIC/TECH' || shortClassesInSchool === 'Klasa V TECH');
  }

  public setClasses(classValue: string): void {
    const newClasses: { label: string; value: string }[] = this.classes.slice(0, -1);

    this.indexClass = newClasses.findIndex((r: { label: string; value: string }) => {
      return r.value === this.form.getRawValue()['class'];
    });

    this.initClassesFromFirstSelectedClass(classValue);
  }

  get developmentLanguageSkillsArray(): FormArray {
    return this.form.get('developmentLanguageSkillsArray') as FormArray;
  }

  public onCheckboxChangeBook(): void {
    this.isCheckedBook = true;
    this.isCheckedOwnTitle = false;
    this.form.get('ownEducationMaterial')?.setValue(false);
    this.form.get('ownTitleStudentBook')?.setValue(null);
  }

  public onCheckboxChangeOwnTitle(): void {
    this.isCheckedOwnTitle = true;
    this.isCheckedBook = false;
    this.form.get('ownEducationMaterial')?.setValue(false);
    this.form.get('studentBookTitle')?.setValue(null);
  }

  public onCheckboxChangeOwnMaterialEducation(): void {
    this.isCheckedOwnTitle = false;
    this.isCheckedBook = false;
    this.form.get('ownEducationMaterial')?.setValue(true);
    this.form.get('studentBookTitle')?.setValue(null);
    this.form.get('ownTitleStudentBook')?.setValue(null);
  }

  isAdditionalComment(): any {
    if (this.form.getRawValue().additionalComment !== null) {
      return {
        text: 'Dodatkowy komentarz',
        style: 'header',
        margin: [0, 10, 0, 0],
      };
    } else {
      return {};
    }
  }

  additionalComment(form: FormGroup): any {
    if (this.form.getRawValue().additionalComment !== null) {
      return {
        text: form.value.additionalComment,
        fontSize: 9,
      };
    } else {
      return {};
    }
  }

  realizedMaterial(form: FormGroup): any {
    if (form.value.allMaterialCompleted) {
      return { text: 'Pierwsza połowa materiału' };
    } else if (form.value.halfMaterialCompleted) {
      return { text: 'Cały materiał' };
    } else if (!form.value.allMaterialCompleted && !form.value.halfMaterialCompleted) {
      return { text: `${form.value.realizedMaterial}` };
    }
  }

  certificationPurposeText(form: FormGroup): any {
    if (form.value.certificationPurposeYES || form.value.certificationPurposeNO) {
      return {
        text: `Stopień opanowania materiału kursowego: ${
          form.value.certificationPurposeYES
            ? 'zrealizowany'
            : form.value.certificationPurposeNO
              ? 'niezrealizowany'
              : ''
        }`,
        bold: true,
        fontSize: 10,
        margin: [0, 10, 0, 0],
      };
    } else {
      return {};
    }
  }

  /**
   * Downloads the report: the file name as it has always been, and the definition from `pdfDefinition`.
   * The PDF-fidelity harness intercepts the `createPdf(...).download(...)` call here, so it stays in this
   * method. The form has no validators, so this runs on every form state.
   */
  public generatePDF(form: FormGroup): any {
    // The name control starts at `null`; an unnamed report still downloads instead of throwing.
    const studentName: string = ((form.value.studentName as string | null) ?? '').trim();
    const fileName: string =
      studentName.split(' ').join('-') + '_year_report_' + shortSchoolYear(this.schoolYears[0]);
    pdfMake.createPdf(this.pdfDefinition(form)).download(fileName);
  }

  /**
   * The `pdfmake` document definition of the report, the one `generatePDF` downloads and the live preview
   * renders (S-18). It never throws for any value the form can hold: since `testing-pdf-input-space` the
   * untouched form (`class` null) and an all-suppressed detail table build. An empty date prints as
   * today's (#163); other empty fields print as they always have (`null`, `undefined`).
   */
  public pdfDefinition(form: FormGroup): unknown {
    const date: string = this.reportDate.print(form.value.date);

    const addSpaceAfterTeacher = (teachers: string[]) => {
      if (!teachers) return;

      return teachers.join(', ');
    };

    const docDefinition = {
      content: [
        {
          image: this.banerLogo,
          width: 200,
          height: 50,
          alignment: 'center',
          margin: [0, 0, 0, 10],
        },
        {
          text: 'RAPORT KOŃCOWOROCZNY',
          style: 'title',
          alignment: 'center',
        },
        {
          text: 'PODSUMOWANIE NAUKI I DALSZE REKOMENDACJE',
          style: 'title',
          alignment: 'center',
        },
        {
          text: [`Imię i Nazwisko ucznia: `, { text: `${form.value.studentName}`, style: 'subtitle' }],
          margin: [0, 5, 0, 5],
          alignment: 'center',
        },
        {
          style: 'tableExample',
          table: {
            widths: ['auto', '*', 'auto', '*'],
            body: [
              [
                { text: 'Data', style: 'tableHeader' },
                { text: `${date}` },
                { text: 'Klasa', style: 'tableHeader' },
                // This form has no validators and no submit gate, so `class` is null on every
                // untouched download. Guarded to the null case only: a set `class` renders exactly
                // as before.
                { text: form.value.class ? `${form.value.class.value}` : '' },
              ],
              [
                { text: 'Lektor', style: 'tableHeader' },
                { text: `${addSpaceAfterTeacher(form.value.teachers)}` },
                {
                  text: 'Tytuł podręcznika',
                  noWrap: true,
                  style: 'tableHeader',
                },
                {
                  text: `${
                    form.value.studentBookTitle
                      ? form.value.studentBookTitle
                      : form.value.ownTitleStudentBook
                        ? form.value.ownTitleStudentBook
                        : 'Własne materiały szkoleniowe'
                  }`,
                },
              ],
              [
                { text: 'Kurs', style: 'tableHeader' },
                { text: `${form.value.course}` },
                {
                  text: 'Zrealizowany materiał',
                  noWrap: true,
                  style: 'tableHeader',
                },
                this.realizedMaterial(form),
              ],
            ],
          },
        },
        this.generateStudentLanguageDetails(form),
        {
          text: 'Prognozowana ścieżka rozwoju językowego',
          style: 'header',
          margin: [0, 20, 0, 5],
        },
        {
          text: 'Całoroczna praca ucznia, jego zaangażowanie podczas zajęć, stopień opanowania materiału oraz wyniki testów bieżących\ni próbnych egzaminów diagnozujących są dla nas bardzo ważne i stanowią podstawę do planowania dalszej ścieżki rozwoju językowego. Na tej podstawie kwalifikujemy uczniów do grup o zbliżonych kompetencjach językowych, możliwościach oraz tempie pracy w kolejnym roku szkolnym.',
          margin: [0, 0, 0, 0],
          fontSize: 9,
        },
        {
          text: 'Podczas tworzenia prognozowanej ścieżki rozwoju bierzemy pod uwagę nie tylko wyniki osiągane przez ucznia, ale również jego indywidualne predyspozycje językowe, systematyczność, motywację oraz aktywność na lekcjach w trakcie całego roku szkolnego.',
          margin: [0, 5, 0, 0],
          fontSize: 9,
        },
        {
          text: 'Warto pamiętać, że prognozowana ścieżka rozwoju językowego nie jest decyzją ostateczną. W zależności od przyszłorocznego poziomu zaangażowania ucznia, regularności utrwalania wiedzy w domu oraz wkładu pracy podczas zajęć, ścieżka ta może ulec zmianie pod koniec kolejnego roku szkolnego.Poniżej przedstawiamy prognozowaną ścieżkę rozwoju językowego ucznia po bieżącym roku nauki.',
          margin: [0, 5, 0, 0],
          fontSize: 9,
        },
        this.generateDevelopmentLanguageSkillsTable(form),
        this.certificationPurposeText(form),
        {
          text: '*Ścieżki egzaminacyjne',
          style: 'subheader',
          margin: [0, 10, 0, 5],
        },
        {
          text: [
            {
              text: 'Fast',
              bold: true,
              fontSize: 9,
            },
            {
              text: ' — ścieżka egzaminacyjna przyspieszonego rozwoju językowego',
              fontSize: 9,
            },
          ],
        },
        { text: '\n', fontSize: 5 },
        {
          text: [
            {
              text: 'Regular',
              bold: true,
              fontSize: 9,
            },
            {
              text: ' — ścieżka egzaminacyjna standardowego rozwoju językowego',
              fontSize: 9,
            },
          ],
        },
        { text: '\n', fontSize: 5 },
        {
          text: [
            {
              text: 'Steady',
              bold: true,
              fontSize: 9,
            },
            {
              text: ' — ścieżka egzaminacyjna stabilnego rozwoju językowego',
              fontSize: 9,
            },
          ],
        },
        { text: '\n', fontSize: 4 },
        this.isAdditionalComment(),
        this.additionalComment(form),
        {
          text: form.value.signature,
          margin: [0, 5, 0, 0],
          fontSize: 9,
        },
      ],
      styles: {
        tableHeader: {
          fontSize: 10,
          bold: true,
        },
        tableExample: {
          margin: [0, 10, 0, 0],
          fontSize: 10,
        },
        gradingScale: {
          margin: [0, 10, 0, 2],
          fontSize: 9,
        },
        tableExams: {
          margin: [0, 10, 0, 10],
          fontSize: 10,
        },
        marksTable: {
          margin: [0, 10, 0, 5],
          fontSize: 10,
        },
        header: {
          bold: true,
          fontSize: 11,
        },
        subheader: {
          fontSize: 10,
          bold: true,
        },
        title: {
          fontSize: 12,
          bold: true,
          alignment: 'justify',
          decoration: 'underline',
        },
        subtitle: {
          fontSize: 11,
          alignment: 'justify',
          bold: true,
        },
        defaultStyle: {
          fontSize: 10,
        },
      },
    };

    return docDefinition;
  }

  private generateRowsInDevelopmentLanguageSkillsTable(form: FormGroup): any {
    const formValue = form.getRawValue();

    const arraySkills: DevelopmentPathInSchool[] = [];

    formValue.developmentLanguageSkillsArray.forEach((row: DevelopmentPathInSchool) => {
      if (!row.shouldDeleteRow) {
        arraySkills.push(row);
      }
    });

    const arrayWithObjects: any[] = [];

    arrayWithObjects.push([
      {
        text: 'Rok szkolny',
        style: 'tableHeader',
        alignment: 'center',
      },
      {
        text: `Klasa ucznia w szkole`,
        style: 'tableHeader',
        alignment: 'center',
      },
      {
        text: 'W kierunku poziomu',
        style: 'tableHeader',
        alignment: 'center',
      },
      {
        text: 'Cel certyfikacyjny',
        style: 'tableHeader',
        alignment: 'center',
      },
      {
        text: 'Egzamin szkolny',
        style: 'tableHeader',
        alignment: 'center',
      },
    ]);

    for (const item of arraySkills) {
      arrayWithObjects.push([
        {
          text: item.schoolYear,
          alignment: 'center',
        },
        {
          text: item.classInSchool,
          alignment: 'center',
        },
        {
          text: item.courseLevel ? item.courseLevel : '',
          alignment: 'center',
        },
        {
          text: item.certificationPurpose ? item.certificationPurpose : '',
          alignment: 'center',
        },
        {
          text: item.schoolExam ? item.schoolExam : '',
          alignment: 'center',
        },
      ]);
    }

    return arrayWithObjects;
  }

  private generateDevelopmentLanguageSkillsTable(form: FormGroup) {
    return {
      style: 'tableExample',
      margin: [0, 5, 0, 2],
      table: {
        widths: ['auto', '*', '*', '*', '*'],
        headerRows: 1,
        body: this.generateRowsInDevelopmentLanguageSkillsTable(form),
      },
    };
  }

  private getBodyInSkills(form: FormGroup) {
    const formValue = form.getRawValue();

    const arrDetails: any[] = [];

    if (!formValue.eofEvaluationDelete) {
      arrDetails.push([
        {
          text: 'Ocena końcoworoczna',
          style: 'tableHeader',
        },
        {
          text: `${formValue.eofEvaluation ? formValue.eofEvaluation : '-'}`,
        },
      ]);
    }

    if (!formValue.frequencyDelete) {
      arrDetails.push([
        {
          text: 'Frekwencja',
          style: 'tableHeader',
        },
        {
          text: `${formValue.frequency ? formValue.frequency + '%' : '-'}`,
        },
      ]);
    }

    if (!formValue.certificationPurposeOnThisYearDelete) {
      arrDetails.push([
        {
          text: 'Stopień opanowania materiału kursowego',
          noWrap: true,
          style: 'tableHeader',
        },
        {
          text: `${formValue.certificationPurposeOnThisYear}`,
        },
      ]);
    }

    if (!formValue.readinessToContinueOnNextLevelDelete) {
      arrDetails.push([
        {
          text: 'Gotowość do kontynuacji nauki na kolejnym poziomie',
          noWrap: true,
          style: 'tableHeader',
        },
        {
          text: `${formValue.readinessToContinueOnNextLevel}`,
        },
      ]);
    }

    if (!formValue.examRecommendationInTableDelete) {
      arrDetails.push([
        {
          text: 'Egzamin Cambridge rekomendowany po bieżącym roku szkolnym',
          noWrap: true,
          style: 'tableHeader',
        },
        {
          text: `${formValue.examRecommendationInTable}`,
        },
      ]);
    }

    if (!formValue.parentDecisionDelete) {
      arrDetails.push([
        {
          text: 'Decyzja Rodzica o podchodzeniu przez ucznia do oficjalnego egzaminu Cambridge',
          noWrap: true,
          style: 'tableHeader',
        },
        {
          text: `${formValue.parentDecision}`,
        },
      ]);
    }

    if (!formValue.recommendationInNextYearInTableDelete) {
      arrDetails.push([
        {
          text: 'Prognozowana ścieżka egzaminacyjna* na przyszły rok szkolny',
          noWrap: true,
          style: 'tableHeader',
        },
        {
          text: `${formValue.recommendationInNextYear}`,
        },
      ]);
    }

    return arrDetails;
  }

  private generateStudentLanguageDetails(form: FormGroup): any {
    const body = this.getBodyInSkills(form);

    // All seven rows are independently suppressible and none is a forced header, so a teacher who
    // ticks every "usuń" checkbox leaves the body empty. pdfmake reads `table.body[0].length`
    // unguarded (`pdfmake.js:518`), so an empty body throws before a single page is laid out and no
    // file reaches the teacher. Emit nothing at this position instead: the teacher removed every
    // row, so a placeholder row would put back content they explicitly deleted, and a forced header
    // row would change the PDF for every other state too. `{}` is this file's existing way of saying
    // "no node here" (`isAdditionalComment`, `certificationPurposeText`) — pdfmake normalises it to
    // an empty text node. Guarded to the empty case only: one surviving row renders exactly as before.
    if (body.length === 0) {
      return {};
    }

    return {
      style: 'tableExample',
      table: {
        widths: ['*', 'auto'],
        body,
      },
    };
  }

  private createForm(): FormGroup {
    return new FormGroup({
      studentName: new FormControl(null),
      name: new FormControl(null),
      sex: new FormControl(null),
      date: new FormControl(this.reportDate.prefill()),
      class: new FormControl(null),
      teachers: new FormControl(null),
      studentBookTitle: new FormControl(null),
      ownTitleStudentBook: new FormControl(null),
      ownEducationMaterial: new FormControl(false),
      course: new FormControl(null),
      realizedMaterial: new FormControl(null),
      allMaterialCompleted: new FormControl(false),
      halfMaterialCompleted: new FormControl(false),

      eofEvaluation: new FormControl(null),
      frequency: new FormControl(null),
      readinessToContinueOnNextLevel: new FormControl(null),

      // table with student development path
      developmentLanguageSkillsArray: new FormArray([]),

      // table with language details
      parentDecision: new FormControl(false),
      certificationPurposeOnThisYear: new FormControl(null),
      examRecommendationInTable: new FormControl(null),
      recommendationInNextYear: new FormControl(null),

      // checkbox in array - delete row
      eofEvaluationDelete: new FormControl(false),
      frequencyDelete: new FormControl(false),
      certificationPurposeOnThisYearDelete: new FormControl(false),
      examRecommendationInTableDelete: new FormControl(false),
      parentDecisionDelete: new FormControl(false),
      recommendationInNextYearInTableDelete: new FormControl(false),
      readinessToContinueOnNextLevelDelete: new FormControl(false),

      comments: new FormArray([]),

      additionalComment: new FormControl(null),
      signature: new FormControl(null),
    });
  }
}
