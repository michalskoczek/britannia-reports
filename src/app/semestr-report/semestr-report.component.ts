import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  Signal,
  signal,
  WritableSignal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
// @ts-expect-error pdfMake
import pdfMake from 'pdfmake/build/pdfmake';
// @ts-expect-error pdfFonts
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { sexes, classes, teachers, books, courses } from '../shared/select-values';
import {
  behaviourMarks,
  frequencyMarks,
  homeworksMarks,
  involvementMarks,
  Marks,
  marks,
  prepareToLectureMarks,
  pronunciationMarks,
  vocabularyMarks,
} from '../shared/marks';
import { additionalExamInformations, examsRecommendations, learningRecommendations } from '../shared/exams';
import { image } from '../shared/images-base64';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ReportType } from '../shared/enum/report-type.enum';
import { Sex } from '../shared/enum/sex.enum';
import {
  MatAccordion,
  MatExpansionPanel,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
} from '@angular/material/expansion';
import { MatCheckbox } from '@angular/material/checkbox';
import { InputTextComponent } from '../shared/components/form/input-text/input-text.component';
import { SelectComponent } from '../shared/components/form/select/select.component';
import { DateComponent } from '../shared/components/form/date/date.component';
import { TextareaComponent } from '../shared/components/form/textarea/textarea.component';
import { ButtonComponent } from '../shared/components/button/button.component';
import { SelectOptions } from '../shared/components/form/select/select-options';
import { ReportTemplateFields, TemplateField } from '../model/report-template.interface';
import { StudentIdentity } from '../model/student.interface';
import { STUDENT_IDENTITY_FIELDS, TEMPLATE_DOMAIN, TEMPLATE_DOMAIN_DEFAULTS } from '../templates/template-domain';
import { TemplatePanelComponent } from '../templates/template-panel/template-panel.component';
import { STUDENT_IDENTITY_DEFAULTS } from '../students/student-domain';
import { StudentPickerComponent } from '../students/student-picker/student-picker.component';
import { counterpartValue } from '../helper/marks/sex-variant';
import { RatingComponent } from '../shared/components/form/rating/rating.component';
import { RatingOption } from '../shared/components/form/rating/rating-option';
import { ChipsComponent } from '../shared/components/form/chips/chips.component';
import { ChoiceCardOption, ChoiceCardsComponent } from '../shared/components/form/choice-cards/choice-cards.component';
import { SegmentComponent } from '../shared/components/form/segment/segment.component';
import { ReportSectionComponent } from '../shared/components/form/report-section/report-section.component';
import { ReportContextComponent } from '../shared/components/form/report-context/report-context.component';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { PdfDownload, PdfDownloadService } from '../shell/pdf-download.service';
import { PdfPreviewService } from '../shell/pdf-preview.service';
import { LayoutService } from '../shared/services/layout.service';
import {
  BOOK_CARD_LIST,
  BOOK_CARD_TITLE,
  BOOK_CARDS,
  BOOK_FROM_LIST,
  bookMaterialValue,
  OWN_BOOK_TITLE,
  toBookCard,
} from '../shared/report-book-choice';
import { merge } from 'rxjs';
import { ReportDate } from '../helper/report-date/report-date';
import { TODAY } from '../shared/today';
import { toCalendarDate, toControlDate, toNativeDate } from '../helper/templates/calendar-date';

pdfMake.vfs = pdfFonts.vfs;

/**
 * The six descriptive-mark controls whose option lists depend on `sex`, each
 * paired with the list `markOptions` builds those options from.
 *
 * `frequency` and `avgMark` are deliberately absent: `frequencyMarks` and
 * `marks` carry no `valueFemale`, so there is nothing to re-map and writing them
 * would be a change to fields this has no business touching.
 *
 * These are all `PER_STUDENT_FIELDS` (`templates/template-domain.ts`). The remap
 * changes their *values*; it does not move any field across the partition, and
 * the picker's own domain stays the four identity controls.
 */
const MARK_CONTROLS: readonly { control: string; list: Marks[] }[] = [
  { control: 'pronunciation', list: pronunciationMarks },
  { control: 'vocabulary', list: vocabularyMarks },
  { control: 'prepareToLecture', list: prepareToLectureMarks },
  { control: 'homeworks', list: homeworksMarks },
  { control: 'involvement', list: involvementMarks },
  { control: 'behaviour', list: behaviourMarks },
];

/**
 * The score each descriptive-mark button shows, by position. Every sex-aware list in `shared/marks.ts`
 * runs Five, Four, Three, Two; a spec asserts it, so a reordered list fails a test instead of
 * mislabelling the buttons.
 */
const MARK_SCORES: readonly string[] = ['5', '4', '3', '2'];

/** The exam-recommendation value whose choice opens the exam select (`onCheckboxChange`). */
const RECOMMEND_EXAM = '3';

/** The short line a collapsed recommendation section shows, by `examRecommendationOptions` value. */
const RECOMMENDATION_SUMMARY_KEYS: Readonly<Record<string, string>> = {
  '1': 'semesterForm.summary.recommendation.afterMock',
  '2': 'semesterForm.summary.recommendation.notRecommended',
  [RECOMMEND_EXAM]: 'semesterForm.summary.recommendation.recommended',
};

/**
 * The controls each section holds, for its status icon. Only `reportType`, `studentName`, `sex` and
 * the six marks are required, so only the context and the descriptive marks can show a count.
 */
const CONTEXT_CONTROLS: string[] = ['studentName', 'name', 'sex', 'class', 'reportType'];
const BASIC_CONTROLS: string[] = [
  'date',
  'course',
  'teachers',
  'ownEducationMaterial',
  'studentBookTitle',
  'ownTitleStudentBook',
  'realizedMaterial',
];
const RATING_CONTROLS: string[] = [
  ...MARK_CONTROLS.map(({ control }) => control),
  'frequency',
  'avgMark',
  'recommendationToCambridgeExam',
  'additionalComment',
];
const RECOMMENDATION_CONTROLS: string[] = [
  'isExamRecommendation',
  'examRecommendationOptions',
  'examRecommendationResult',
];
const SIGNATURE_CONTROLS: string[] = ['signature'];

/** The identity fields a report cannot be generated without; while one is invalid, the fields show. */
const REQUIRED_IDENTITY_CONTROLS: readonly string[] = ['studentName', 'sex'];

/**
 * Every required control, in form order, with the label the form shows for it. While one is invalid the
 * PDF cannot be downloaded, and "Generuj PDF" names it (FR-023 amendment, 2026-12-16).
 */
const REQUIRED_FOR_PDF: readonly { control: string; label: string }[] = [
  { control: 'reportType', label: 'semesterForm.period' },
  { control: 'studentName', label: 'nameAndLastNameStudent' },
  { control: 'sex', label: 'maleFemale' },
  { control: 'pronunciation', label: 'pronunciation' },
  { control: 'vocabulary', label: 'vocabulary' },
  { control: 'prepareToLecture', label: 'preparationForClasses' },
  { control: 'homeworks', label: 'homework' },
  { control: 'involvement', label: 'engagement' },
  { control: 'behaviour', label: 'behaviourInClass' },
];

/** The pieces of a collapsed section's summary, joined; empty pieces are left out. */
const joinSummary = (parts: (string | null | undefined)[]): string =>
  parts.filter((part: string | null | undefined): part is string => !!part && part.trim() !== '').join(' · ');

@Component({
  selector: 'app-semestr-report',
  templateUrl: './semestr-report.component.html',
  styleUrls: ['./semestr-report.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    MatAccordion,
    MatExpansionPanel,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    MatCheckbox,
    InputTextComponent,
    SelectComponent,
    DateComponent,
    TextareaComponent,
    ButtonComponent,
    TemplatePanelComponent,
    StudentPickerComponent,
    RatingComponent,
    ChipsComponent,
    ChoiceCardsComponent,
    SegmentComponent,
    ReportSectionComponent,
    ReportContextComponent,
    MatIcon,
    MatTooltip,
  ],
})
export class SemestrReportComponent implements OnInit {
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly pdfPreview = inject(PdfPreviewService);
  private readonly pdfDownload = inject(PdfDownloadService);

  /** On a phone the round button in the row with the report's name replaces this report's own. */
  protected readonly isPhone: Signal<boolean> = inject(LayoutService).isPhone;

  /** Today's date for an empty report date, in the form and in the PDF. */
  private readonly reportDate = new ReportDate(inject(TODAY));

  /** Changes on every language switch, so the translated missing-field list follows it. */
  private readonly lang = toSignal(this.translate.onLangChange);

  constructor() {
    this.translate.setFallbackLang('pl');
  }
  title = 'britannia-reports';

  public form!: FormGroup;

  private readonly domainFields: WritableSignal<ReportTemplateFields> = signal<ReportTemplateFields>({
    ...TEMPLATE_DOMAIN_DEFAULTS,
  });

  /**
   * What `app-template-panel` reads as `currentFields` — the left-hand side of the
   * FR-011 diff, kept current from `form.valueChanges`.
   *
   * A signal rather than `[currentFields]="collectTemplateFields()"` in the
   * binding: `currentFields` is a signal input, so a fresh object on every
   * change-detection pass would leave it permanently dirty. Same trap
   * `markOptions` below caches around.
   */
  public readonly templateFields: Signal<ReportTemplateFields> = this.domainFields.asReadonly();

  private readonly identityFields: WritableSignal<StudentIdentity> = signal<StudentIdentity>({
    ...STUDENT_IDENTITY_DEFAULTS,
  });

  /**
   * What `app-student-picker` reads as `currentIdentity` — the left-hand side of
   * the FR-013 diff, kept current from the same `form.valueChanges` subscription
   * that feeds `templateFields`.
   *
   * A signal for the same reason `templateFields` is one: `currentIdentity` is a
   * signal input, so a fresh object on every change-detection pass would leave
   * it permanently dirty.
   */
  public readonly studentIdentity: Signal<StudentIdentity> = this.identityFields.asReadonly();

  public readonly sexes: string[] = sexes;
  public readonly classes: { label: string; value: string }[] = classes;
  public readonly teachers: string[] = teachers;
  public readonly books: string[] = books;
  public readonly courses: string[] = courses;

  public readonly marks: Marks[] = marks;

  public readonly pronunciationMarks: Marks[] = pronunciationMarks;
  public readonly vocabularyMarks: Marks[] = vocabularyMarks;
  public readonly prepareToLectureMarks: Marks[] = prepareToLectureMarks;
  public readonly homeworksMarks: Marks[] = homeworksMarks;
  public readonly involvementMarks: Marks[] = involvementMarks;
  public readonly behaviourMarks: Marks[] = behaviourMarks;
  public readonly frequencyMarks: Marks[] = frequencyMarks;

  public isCheckedBook = false;
  public isCheckedOwnTitle = false;

  public learningRecommendations: string[] = learningRecommendations;

  public isChecked = false;

  private readonly imageLogo: string = image;
  private readonly semesterText: string = 'semestralny';
  private readonly trimesterText: string = '(trymestr 1.)';
  private readonly trimesterTextTitle: string = 'po pierwszym trymestrze';
  private readonly semesterTextMark: string = 'semestralna';

  public readonly additionalExamInformations: string[] = additionalExamInformations;

  public readonly addExamInfoCambridge: string[] = [...additionalExamInformations];

  private readonly checkmarkLogo: string =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAAAXNSR0IArs4c6QAAAv5JREFUaEPtmDmrFEEUhb8Hboio4C4q4gauKGaCkRsGgmjimoggLoFiZmAomIhooGIgZiIugQgKLmiouP0C/4Br7NrnUSXz+k1P3dvT7fTAVDYzp6rOuffUrVszRJ+PoT7nz0BArzM4yMAgA+kITAfuAeuAE8DN1ilNt9AM4EkmYE0g/Qc4BlyNIposQOSfAqtzSZKIo8A1fd9UAUXko5bfwCHZqYkCZobIr0ocj1/AwaYJEPlnwMr02R5GfGqSgFmB/AojecGeN0WA1Tat2j4Am5sgwGsbiRgm3wQLyTYqlVbPjyDf6zJaxvP/It/ri6wS8kUZWAScAz4CZ4Efjqpggc5V9QCWWcAB8z54/nN+Tv4QrwceAoqQxl1gD/DTsVkn6OzgeU+pHGWbomZuU+j6JucY3AH2ViBC5HVJLXcEQ5HfompTNCdmYD9wAxhbALwN7AN0fZcZ84JtljgmF9omn4HjwGVDYyeBh7NzoUbKM8qQfxc8/yW1kTLwHcjbpmjedeAIoJbWMuaHyC+2gAPGTF54CbgP7HRscAVQ1lIiFgTPe8i/DZ5PRj7ylYCJwKOsOmx0iLgEnOwgokzkTZ7Pc4yHeEoobyqj1nExs9+pNuAykS9FPlooctDj+QXgqdEXgNMtIkRel5QuQ+soTT4vQJ91S74EPL49D5wBlgYrLrQyB94Ez391zBkBbddOi4BEyMfW8Q2YBIyxTqiCfLsMxP0VTdlpjoOQB6pSqRt2VG/jWaSTAP2mvzPk52neRRN4V51P7Z16ka0NIqamFjL+Xin5VAYipw3A4+BxI8+2sMrJWwUIp/fnA2BCSQXuG9a6T8pCrevsANRaj7MuHnCvga3Zza1KVfnwCNDm20PvNN7IpLbIx/29AjRPjZ/eB0Vvh7j2K2BbXZHvRoDm7gJudRBRe+S7FdBJxH8j76lCRZbfHTIRWwj1Njqw5n7eeJYKYWXOQH4x2Umttf49OBBeeN3yMs+vQoB5szqAAwF1RNWz5iADnmjVge37DPwFRASGR52JQuMAAAAASUVORK5CYII=';

  private readonly emptyImageLogo: string =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFoAAABICAIAAAD51HXFAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAACOSURBVHhe7dAxAQAwEAOh+jedrn8eQAJvHDpCR+gIHaEjdISO0BE6QkfoCB2hI3SEjtAROkJH6AgdoSN0hI7QETpCR+gIHaEjdISO0BE6QkfoCB2hI3SEjtAROkJH6AgdoSN0hI7QETpCR+gIHaEjdISO0BE6QkfoCB2hI3SEjtAROkJH6AgdoSN0hI5j+48/qHbII7vkAAAAAElFTkSuQmCC';

  protected readonly ReportType = ReportType;
  protected readonly Sex = Sex;
  protected readonly examsRecommendations = examsRecommendations;

  /** Attendance marks carry no female variant, so this list never depends on `sex`. */
  protected readonly frequencyOptions: SelectOptions<string>[] = frequencyMarks.map((mark) => ({
    label: mark.viewValue,
    value: mark.value,
  }));

  /**
   * The three exam-recommendation cards. Values and labels are exactly the ones the radio buttons
   * carried, so `examRecommendationOptions` and the PDF see no change.
   */
  protected readonly examRecommendationCards: SelectOptions<string>[] = [
    {
      label: 'Rekomendacje egzaminacyjne zostaną przekazane po kolejnym próbnym teście Cambridge.',
      value: '1',
    },
    {
      label: 'Nie rekomenduję wzięcia udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.',
      value: '2',
    },
    {
      label: 'Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.',
      value: RECOMMEND_EXAM,
    },
  ];

  /** `reportType` as a segment; the labels are the ones its radio buttons carried. */
  protected readonly reportTypeOptions: SelectOptions<string>[] = [
    { label: 'semester', value: ReportType.SEMESTER },
    { label: 'firstTrimesterReport', value: ReportType.TRIMESTER },
  ];

  /** `sex` as a segment, in `sexes` order; the labels are the keys `app-select` translated. */
  protected readonly sexOptions: SelectOptions<string>[] = sexes.map((sex: string) => ({ label: sex, value: sex }));

  /** The three book cards, in the old radio order (`shared/report-book-choice.ts`). */
  protected readonly bookCards: ChoiceCardOption[] = BOOK_CARDS;

  /**
   * The chosen book card. Deliberately outside `form`: `app-choice-cards` holds a `string | null` and
   * the own-materials choice has to leave `ownEducationMaterial` at the radio's `null`, so the cards
   * cannot bind the control. Kept in step with it by `ngOnInit`.
   */
  protected readonly bookChoice: FormControl<string | null> = new FormControl<string | null>(null);

  protected readonly contextControls: string[] = CONTEXT_CONTROLS;
  protected readonly basicControls: string[] = BASIC_CONTROLS;
  protected readonly ratingControls: string[] = RATING_CONTROLS;
  protected readonly recommendationControls: string[] = RECOMMENDATION_CONTROLS;
  protected readonly signatureControls: string[] = SIGNATURE_CONTROLS;

  /** `form.value`, kept current by the same `valueChanges` subscription that feeds the panels. */
  private readonly formValue: WritableSignal<Record<string, any>> = signal<Record<string, any>>({});

  /**
   * What each collapsed section says. Translate keys stay keys here and go through the `translate`
   * pipe in the template, so a language switch updates them.
   */
  protected readonly contextSummary = computed(() => {
    const value: Record<string, any> = this.formValue();

    return {
      studentName: (value['studentName'] as string | null) ?? '',
      classKey: classes.find((item: { label: string; value: string }) => item.value === value['class'])?.label ?? '',
      periodKey: value['reportType'] === ReportType.SEMESTER ? 'semester' : 'firstTrimesterReport',
    };
  });

  protected readonly basicSummary: Signal<string> = computed(() => {
    const value: Record<string, any> = this.formValue();
    const date: Date | null = toNativeDate(value['date']);
    const teachers: string[] = Array.isArray(value['teachers']) ? value['teachers'] : [];

    return joinSummary([
      date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('pl-PL') : null,
      value['course'] as string | null,
      teachers.join(', '),
    ]);
  });

  protected readonly ratingSummary = computed(() => {
    const value: Record<string, any> = this.formValue();

    return {
      count: MARK_CONTROLS.filter(({ control }) => !!value[control]).length,
      avgMark: (value['avgMark'] as string | null) ?? '',
    };
  });

  protected readonly recommendationSummaryKey: Signal<string> = computed(() => {
    const value: Record<string, any> = this.formValue();

    if (!value['isExamRecommendation']) {
      return 'semesterForm.summary.notAdded';
    }

    return (
      RECOMMENDATION_SUMMARY_KEYS[value['examRecommendationOptions'] as string] ?? 'semesterForm.summary.notChosen'
    );
  });

  protected readonly signatureSummary: Signal<string> = computed(
    () => (this.formValue()['signature'] as string | null) ?? ''
  );

  protected readonly joinSummary = joinSummary;

  /**
   * The label keys of the required fields that are still invalid, in form order; empty when the PDF can be
   * downloaded. Read from `formValue`, which is set after validation runs, so the status is current.
   */
  protected readonly missingForPdf: Signal<string[]> = computed(() => {
    this.formValue();

    return REQUIRED_FOR_PDF.filter(({ control }) => this.form.controls[control].invalid).map(
      ({ label }) => label
    );
  });

  /** The same list, translated and joined, for the "Uzupełnij: …" tooltip and description. */
  protected readonly missingForPdfLabels: Signal<string> = computed(() => {
    this.lang();

    return this.missingForPdf()
      .map((key: string) => this.translate.instant(key) as string)
      .join(', ');
  });

  /** What the live preview shows (S-17): the definition `generatePDF` downloads, for the current form. */
  private readonly previewDefinition: Signal<unknown> = computed(() => {
    this.formValue();

    return this.pdfDefinition(this.form);
  });

  /** "Generuj PDF" on a phone, in the row with the report's name: the same download and the same gate. */
  private readonly phoneDownload: Signal<PdfDownload | null> = computed(() => {
    this.formValue();
    this.lang();

    return {
      disabled: this.form.invalid,
      missingMessage: this.missingForPdf().length
        ? (this.translate.instant('semesterForm.missingForPdf', { fields: this.missingForPdfLabels() }) as string)
        : '',
      download: () => this.generatePDF(this.form),
    };
  });

  /** The template the report follows, as the panel names it; shown in the collapsed context line. */
  protected readonly appliedTemplateName: WritableSignal<string> = signal('');

  /**
   * Whether the four identity fields under the context strip are on screen. Open on a blank form;
   * opens by itself whenever a required one becomes invalid; never closes by itself — not while the
   * teacher types, not after a pick (owner's decision 2026-12-14). Only the toggle closes it.
   */
  protected readonly identityOpen: WritableSignal<boolean> = signal(true);

  protected toggleIdentity(): void {
    this.identityOpen.update((open: boolean) => !open);
  }

  private identityMissing(): boolean {
    return REQUIRED_IDENTITY_CONTROLS.some((name: string) => this.form.controls[name].invalid);
  }

  private readonly markOptionsCache = new Map<Marks[], { isMale: boolean; options: RatingOption[] }>();

  /**
   * The descriptive marks used to flip both label and value inline
   * (`sex === MALE ? mark.value : mark.valueFemale`). `app-rating` binds `option.value`, so the
   * sex-awareness moves from the binding into the option list — the value written into the control is
   * unchanged for identical user input.
   *
   * Results are cached per source list and invalidated when `sex` flips, so the template gets the same
   * array reference on every change-detection pass. Returning a fresh array each pass would make the
   * signal input dirty forever. `score` is the button label, taken from the position (`MARK_SCORES`).
   */
  protected markOptions(list: Marks[]): RatingOption[] {
    const isMale = this.form.controls['sex'].value === Sex.MALE;
    const cached = this.markOptionsCache.get(list);

    if (cached && cached.isMale === isMale) {
      return cached.options;
    }

    const options: RatingOption[] = list.map((mark: Marks, index: number) => ({
      score: MARK_SCORES[index],
      label: (isMale ? mark.viewValue : mark.viewValueFemale) as string,
      value: (isMale ? mark.value : mark.valueFemale) as string,
    }));

    this.markOptionsCache.set(list, { isMale, options });

    return options;
  }

  /**
   * Which variant the six descriptive-mark controls currently hold, as of the
   * last `sex` emission this component acted on.
   *
   * Tracked rather than derived, because the remap has to know which *direction*
   * a change went — and because `markOptions` reads the control while the same
   * `sex` value is in play, the two can only agree if they use the same
   * predicate (`=== Sex.MALE`) over the same value.
   */
  private wasMale = false;

  ngOnInit(): void {
    this.form = this.createForm();
    this.domainFields.set(this.collectTemplateFields());
    this.identityFields.set(this.collectStudentIdentity());
    this.wasMale = this.form.controls['sex'].value === Sex.MALE;
    this.formValue.set(this.form.value);
    this.bookChoice.setValue(toBookCard(this.form.controls['ownEducationMaterial'].value), { emitEvent: false });
    this.identityOpen.set(this.identityMissing());

    this.pdfPreview.register(this.previewDefinition);
    this.destroyRef.onDestroy(() => this.pdfPreview.clear(this.previewDefinition));
    this.pdfDownload.register(this.phoneDownload);
    this.destroyRef.onDestroy(() => this.pdfDownload.clear(this.phoneDownload));

    merge(...REQUIRED_IDENTITY_CONTROLS.map((name: string) => this.form.controls[name].statusChanges))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.identityMissing()) {
          this.identityOpen.set(true);
        }
      });

    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.domainFields.set(this.collectTemplateFields());
      this.identityFields.set(this.collectStudentIdentity());
      this.formValue.set(this.form.value);
    });

    // Every write of the control — a card choice, a template apply, a handler — moves the cards.
    this.form.controls['ownEducationMaterial'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((material: unknown) => this.bookChoice.setValue(toBookCard(material), { emitEvent: false }));

    // The *child* stream, not the group's. `FormGroup.patchValue` writes each
    // child with `onlySelf: true`, so `sex` emits in the middle of a picker's
    // patch rather than after it — which is what lets the remap run before the
    // teacher ever sees a blank select. What makes that safe is an invariant,
    // not the ordering: the remap reads `sex` and the six mark controls and
    // nothing else. A change that makes it read another identity field has to
    // move this hook to `form.valueChanges`.
    this.form.controls['sex'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((sex: unknown) => this.onSexChange(sex));
  }

  /**
   * Keeps the six descriptive-mark controls in the same gender as the form
   * (FR-013 amendment).
   *
   * Keyed on `sex` rather than on the picker, so changing the select by hand
   * behaves identically to picking a student of the other sex — the hazard
   * predates the picker, which only makes it one click away.
   *
   * The guard is the same predicate `markOptions` uses, and it is also what
   * stops the re-entrant pass: `patchValue` below re-enters the group's
   * `valueChanges`, but it never writes `sex`, so a second visit here finds no
   * flip and returns.
   */
  private onSexChange(sex: unknown): void {
    const isMale: boolean = sex === Sex.MALE;

    if (isMale === this.wasMale) {
      return;
    }

    this.wasMale = isMale;

    const patch: Record<string, string | null> = {};

    for (const { control, list } of MARK_CONTROLS) {
      patch[control] = counterpartValue(list, this.form.get(control)?.value ?? null, isMale);
    }

    this.form.patchValue(patch);
  }

  /**
   * Reads the template domain out of `form` (FR-010).
   *
   * Driven by `TEMPLATE_DOMAIN` rather than a hand-written list, so widening the
   * domain in `S-04` needs no edit here. The other 38 controls are not read at
   * all — this is the half of the field-domain boundary that keeps a student's
   * identity and every assessment field out of a saved template.
   */
  public collectTemplateFields(): ReportTemplateFields {
    const fields: Record<TemplateField, unknown> = { ...TEMPLATE_DOMAIN_DEFAULTS };

    for (const field of TEMPLATE_DOMAIN) {
      fields[field] = this.toStored(field, this.form.get(field)?.value);
    }

    return fields as ReportTemplateFields;
  }

  /**
   * Writes a template payload into `form` and brings the book-visibility booleans
   * back into agreement with it (FR-011).
   *
   * `patchValue` over the domain keys only. `setValue` on the whole form would
   * reach all 48 controls — including `studentName`, `sex` and the six required
   * descriptive marks, which no template may touch.
   */
  public applyTemplateFields(fields: ReportTemplateFields): void {
    const patch: Record<string, unknown> = {};

    for (const field of TEMPLATE_DOMAIN) {
      patch[field] = this.toControl(field, fields[field]);
    }

    this.form.patchValue(patch);
    this.syncBookVisibility(fields);
  }

  /**
   * Reads who the report is about out of `form` (FR-013).
   *
   * Driven by `STUDENT_IDENTITY_FIELDS` rather than a hand-written list, the same
   * way `collectTemplateFields` is driven by `TEMPLATE_DOMAIN` — the two sets are
   * disjoint halves of the partition, so neither method can read the other's
   * fields even by accident.
   *
   * `studentName` is the one value coerced: `StudentIdentity` types it as
   * `string` while the control starts at `null`. Without the fallback a blank
   * form would hand the picker a `null` name, and the diff would report it as a
   * field the pick is about to overwrite.
   */
  public collectStudentIdentity(): StudentIdentity {
    const identity: Record<keyof StudentIdentity, unknown> = { ...STUDENT_IDENTITY_DEFAULTS };

    for (const field of STUDENT_IDENTITY_FIELDS) {
      identity[field] = this.form.get(field)?.value ?? STUDENT_IDENTITY_DEFAULTS[field];
    }

    return identity as StudentIdentity;
  }

  /**
   * Writes a picked student into `form` (FR-013).
   *
   * `patchValue` over the four identity keys only. The other 44 controls are not
   * named here at all — that is the disjoint-domain rule the picker rests on, and
   * what keeps a pick from touching a template field or, far worse, a mark.
   *
   * No `toStored` / `toControl` equivalent: none of the four needs a conversion,
   * because the roster stores `class` as a value from the same `classes` constant
   * this form binds and `sex` as the same `Sex` member.
   *
   * The keys are written in `STUDENT_IDENTITY_FIELDS` order, which puts `sex`
   * before `class`. `FormGroup.patchValue` writes each child with
   * `onlySelf: true`, so the `sex` control emits mid-patch — `S-04` Phase 3 hangs
   * the descriptive-mark remap off exactly that emission.
   */
  public applyStudentIdentity(identity: StudentIdentity): void {
    const patch: Record<string, unknown> = {};

    for (const field of STUDENT_IDENTITY_FIELDS) {
      patch[field] = identity[field];
    }

    this.form.patchValue(patch);
  }

  /** One domain value on its way out of `form`. */
  private toStored(field: TemplateField, value: unknown): unknown {
    switch (field) {
      case 'date':
        return toCalendarDate(this.reportDate.chosen(value));

      // Selecting "own training materials" leaves the control `undefined` — that
      // radio binds no `value`, and the group's writeback lands after the
      // `onCheckboxChangeOwnMaterialEducation` handler has set `true`. Firestore
      // rejects `undefined` and no member of the stored union describes it, so it
      // is stored as the `true` the handler intended.
      case 'ownEducationMaterial':
        return value === undefined ? true : value;

      default:
        return value ?? TEMPLATE_DOMAIN_DEFAULTS[field];
    }
  }

  /** One stored value on its way into `form`. The inverse of `toStored`. */
  private toControl(field: TemplateField, value: unknown): unknown {
    switch (field) {
      case 'date':
        return this.reportDate.orPrefill(toControlDate(value));

      // Only `undefined` re-checks the own-materials radio, because that is the
      // `value` it compares against. Patching `true` would leave all three blank.
      case 'ownEducationMaterial':
        return value === true ? undefined : value;

      default:
        return value;
    }
  }

  /**
   * `studentBookTitle` and `ownTitleStudentBook` render behind booleans that live
   * outside `form`, so applying a template that fills one without raising its flag
   * would put a value into `form.value` — and therefore into the PDF — behind a
   * field the teacher cannot see.
   *
   * A stored title shows its field even when the radio selection disagrees:
   * showing a field the teacher did not ask for is recoverable, printing a value
   * they could not see is not.
   *
   * `isChecked` is deliberately untouched. It gates `examRecommendationResult`,
   * which is a per-student field and never in a template.
   */
  private syncBookVisibility(fields: ReportTemplateFields): void {
    this.isCheckedBook = fields.studentBookTitle !== null || fields.ownEducationMaterial === BOOK_FROM_LIST;
    this.isCheckedOwnTitle = fields.ownTitleStudentBook !== null || fields.ownEducationMaterial === OWN_BOOK_TITLE;
  }

  get comments(): FormArray {
    return this.form.get('comments') as FormArray;
  }

  get recommendations(): FormArray {
    return this.form.get('recommendations') as FormArray;
  }

  get listeningA1Array(): FormArray {
    return this.form.get('listeningA1Array') as FormArray;
  }

  get writingAndReadingA1Array(): FormArray {
    return this.form.get('writingAndReadingA1Array') as FormArray;
  }

  get speakingA1Array(): FormArray {
    return this.form.get('speakingA1Array') as FormArray;
  }

  get listeningA2B1Array(): FormArray {
    return this.form.get('listeningA2B1Array') as FormArray;
  }

  get readingA2B1Array(): FormArray {
    return this.form.get('readingA2B1Array') as FormArray;
  }

  get writingA2B1Array(): FormArray {
    return this.form.get('writingA2B1Array') as FormArray;
  }

  get speakingA2B1Array(): FormArray {
    return this.form.get('speakingA2B1Array') as FormArray;
  }

  get listeningB2C1Array(): FormArray {
    return this.form.get('listeningB2C1Array') as FormArray;
  }

  get readingB2C1Array(): FormArray {
    return this.form.get('readingB2C1Array') as FormArray;
  }

  get useOfEnglishB2C1Array(): FormArray {
    return this.form.get('useOfEnglishB2C1Array') as FormArray;
  }

  get writingB2C1Array(): FormArray {
    return this.form.get('writingB2C1Array') as FormArray;
  }

  get speakingB2C1Array(): FormArray {
    return this.form.get('speakingB2C1Array') as FormArray;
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

  /**
   * A book card choice, turned into what the radio group did: the same handler as the radio's
   * `change`, then the value the group's writeback left — `'1'`, `'2'`, or `null` for own materials,
   * whose radio bound no `value`. Marked dirty because the cards write a control outside `form`,
   * and the unsaved-report prompt reads `form.dirty`.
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

  public onCheckboxChange(): void {
    this.isChecked = !this.isChecked;
  }

  /**
   * The cards call the same handlers the three radio buttons did, chosen by value. Like a radio's
   * `change`, `selectionChange` fires only when a card becomes chosen, never on a form write.
   */
  protected onRecommendationChoice(value: string): void {
    if (value === RECOMMEND_EXAM) {
      this.onCheckboxChange();
    } else {
      this.onCheckboxChangeRecommendation();
    }
  }

  public onCheckboxChangeRecommendation(): void {
    this.isChecked = false;
    this.form.get('examRecommendationResult')?.setValue(null);
  }

  /**
   * Downloads the report: the file name as it has always been, and the definition from `pdfDefinition`.
   * The PDF-fidelity harness intercepts the `createPdf(...).download(...)` call here, so it stays in this
   * method. Called only while the form is valid (the button is disabled otherwise), so `studentName` is set.
   */
  public generatePDF(form: FormGroup): any {
    const fileName: string = form.value.studentName.split(' ').join('-') + '_semester_report';
    pdfMake.createPdf(this.pdfDefinition(form)).download(fileName);
  }

  /**
   * The `pdfmake` document definition of the report, the one `generatePDF` downloads and the live preview
   * renders (S-17). It never throws for any value the form can hold: the only throwing states were the
   * six descriptive marks while still empty (`null.replace`), and the three mark helpers below return
   * `''` for exactly `null` / `undefined`. A required mark is then empty, so the form is invalid and the
   * download is blocked; every downloadable PDF keeps a byte-identical definition.
   */
  public pdfDefinition(form: FormGroup): unknown {
    const date: string = this.reportDate.print(form.value.date);

    const commentsArray: string[] = [];
    form.value.comments.forEach((comment: string) => commentsArray.push(comment));

    const recommendationsArray: string[] = [];
    form.value.recommendations.forEach((comment: string) => recommendationsArray.push(comment));

    const changeXToStudentName = (textValue: string | null | undefined, studentName: string): string => {
      if (textValue == null) return '';

      return textValue.replace(textValue[0], studentName);
    };

    const changeXToYValue = (textValue: string | null | undefined, yValue: string): string => {
      if (textValue == null) return '';

      return textValue.replace(textValue[0], yValue);
    };

    const changeXToEmptyValue = (textValue: string | null | undefined): string => {
      if (textValue == null) return '';

      return textValue.replace(/^X\s+(\w)/, (match, firstLetter) => firstLetter.toUpperCase());
    };

    const addSpaceAfterTeacher = (teachers: string[]) => {
      if (!teachers) return;

      return teachers.join(', ');
    };

    const docDefinition = {
      content: [
        {
          text: 'PODSUMOWANIE NAUKI I REKOMENDACJE',
          style: 'title',
          alignment: 'left',
        },
        {
          columns: [
            {
              stack: [
                {
                  text: `Raport ${
                    form.get('reportType')?.value === ReportType.SEMESTER ? this.semesterText : this.trimesterTextTitle
                  }`,
                  style: 'subheader',
                },
                {
                  text: [`Imię i Nazwisko ucznia: `, { text: `${form.value.studentName}`, style: 'subtitle' }],
                  margin: [0, 5, 0, 0],
                  style: 'subheader',
                },
              ],
              width: '*',
            },
            {
              image: this.imageLogo,
              width: 75,
              height: 55,
              alignment: 'right',
              margin: [0, -20, 0, 0],
            },
          ],
          columnGap: 10,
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
                { text: `${form.value.class}` },
              ],
              [
                { text: 'Lektor', style: 'tableHeader' },
                { text: `${addSpaceAfterTeacher(form.value.teachers)}` },
                { text: 'Tytuł podręcznika', style: 'tableHeader' },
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
                { text: 'Zrealizowany materiał', style: 'tableHeader' },
                { text: `${form.value.realizedMaterial}` },
              ],
            ],
          },
        },
        {
          style: 'tableMarginTopBottom',
          table: {
            widths: ['auto', '*'],
            headerRows: 1,
            body: [
              [
                {
                  text: 'Kategoria',
                  style: 'tableHeader',
                  alignment: 'center',
                },
                {
                  text: 'Opis',
                  style: 'tableHeader',
                  alignment: 'center',
                },
              ],
              [
                { text: 'Wymowa' },
                {
                  text: `${changeXToStudentName(form.value.pronunciation, form.value.name)}`,
                },
              ],
              [
                { text: 'Słownictwo' },
                {
                  text: `${changeXToYValue(
                    form.value.vocabulary,
                    form.value.sex === Sex.MALE ? 'Uczeń' : 'Uczennica'
                  )}`,
                },
              ],
              [
                { text: 'Przygotowanie do zajęć' },
                {
                  text: `${changeXToEmptyValue(form.value.prepareToLecture)}`,
                },
              ],
              [
                { text: 'Prace domowe' },
                {
                  text: `${changeXToYValue(form.value.homeworks, form.value.sex === Sex.MALE ? 'Uczeń' : 'Uczennica')}`,
                },
              ],
              [
                { text: 'Zaangażowanie' },
                {
                  text: `${changeXToStudentName(form.value.involvement, form.value.name)}`,
                },
              ],
              [
                { text: 'Zachowanie' },
                {
                  text: `${changeXToEmptyValue(form.value.behaviour)}`,
                },
              ],
              [
                { text: 'Frekwencja' },
                {
                  text: `${form.value.frequency}`,
                },
              ],
            ],
          },
        },
        {
          style: 'tableExample',
          table: {
            widths: [
              '20%',
              'auto',
              'auto',
              'auto',
              'auto',
              'auto',
              'auto',
              'auto',
              'auto',
              'auto',
              'auto',
              'auto',
              'auto',
            ],
            body: [
              [
                { text: 'Uzyskane oceny' },
                {
                  text: 'Szczegółowe zestawienie ocen oraz ich opis znajdują się w dzienniku elektronicznym EduSky.',
                  colSpan: 12,
                },
                {},
                {},
                {},
                {},
                {},
                {},
                {},
                {},
                {},
                {},
                {},
              ],
              [
                {
                  text: `Ocena ${
                    form.value.reportType === ReportType.SEMESTER ? this.semesterTextMark : this.trimesterText
                  }`,
                },
                {
                  text: `${form.value.avgMark ? form.value.avgMark : '-'}`,
                  alignment: 'left',
                  colSpan: 12,
                },
                {},
                {},
                {},
                {},
                {},
                {},
                {},
                {},
                {},
                {},
                {},
              ],
              [
                { text: 'Nasza skala ocen', rowSpan: 2, alignment: 'left' },
                { text: '100%+', alignment: 'left', fontSize: 8 },
                { text: '96-100%', alignment: 'center', fontSize: 8 },
                { text: '90-95%', alignment: 'center', fontSize: 8 },
                { text: '85-89%', alignment: 'center', fontSize: 8 },
                { text: '80-84%', alignment: 'center', fontSize: 8 },
                { text: '75-79%', alignment: 'center', fontSize: 8 },
                { text: '70-74%', alignment: 'center', fontSize: 8 },
                { text: '64-69%', alignment: 'center', fontSize: 8 },
                { text: '60-63%', alignment: 'center', fontSize: 8 },
                { text: '51-63%', alignment: 'center', fontSize: 8 },
                { text: '45-54%', alignment: 'center', fontSize: 8 },
                { text: '0-44%', alignment: 'center', fontSize: 8 },
              ],
              [
                {},
                { text: '6*', alignment: 'center', fontSize: 8 },
                { text: '5', alignment: 'center', fontSize: 8 },
                { text: '5-', alignment: 'center', fontSize: 8 },
                { text: '4+', alignment: 'center', fontSize: 8 },
                { text: '4', alignment: 'center', fontSize: 8 },
                { text: '4-', alignment: 'center', fontSize: 8 },
                { text: '3+', alignment: 'center', fontSize: 8 },
                { text: '3', alignment: 'center', fontSize: 8 },
                { text: '3-', alignment: 'center', fontSize: 8 },
                { text: '2+', alignment: 'center', fontSize: 8 },
                { text: '2', alignment: 'center', fontSize: 8 },
                { text: '1', alignment: 'center', fontSize: 8 },
              ],
            ],
          },
        },
        {
          text: '* Ocena celująca przyznawana jest za osiągnięcia specjalne, w szczególności za wyróżniające się odpowiedzi ustne lub pisemne.',
          fontSize: 7,
        },
        this.additionalComment(form),
        this.recommendationExamTitle(form),
        this.examRecommendationToCambridge(form),
        {
          text: 'Międzynarodowe egzaminy Cambridge w Britannii – informacje',
          style: 'header',
          margin: [0, 5, 0, 2],
        },
        {
          // A copy: pdfmake replaces the items of the list it renders, and the Cambridge builder and the
          // live previews read the same shared list (S-20)
          ul: [...this.additionalExamInformations],
          fontSize: 9,
          margin: [0, 0, 0, 0],
        },
        {
          text: form.value.signature,
          margin: [0, 5, 0, 0],
          fontSize: 10,
          alignment: 'right',
        },
      ],
      styles: {
        tableHeader: {
          fontSize: 9,
          bold: true,
        },
        tableExample: {
          margin: [0, 5, 0, 2],
          fontSize: 9,
        },
        tableExams: {
          margin: [0, 0, 0, 5],
          fontSize: 9,
        },
        tableMarginTopBottom: {
          margin: [0, 5, 0, 5],
          fontSize: 9,
        },
        marksTable: {
          margin: [0, 5, 0, 5],
          fontSize: 8,
        },
        header: {
          bold: true,
          fontSize: 10,
        },
        subheader: {
          fontSize: 10,
          bold: true,
        },
        title: {
          fontSize: 13,
          bold: true,
          alignment: 'justify',
          decoration: 'underline',
        },
        subtitle: {
          fontSize: 12,
          alignment: 'justify',
          bold: true,
        },
        defaultStyle: {
          fontSize: 10,
        },
        recommendation: {
          fontSize: 11,
          bold: true,
          margin: [0, 10, 0, 10],
        },
      },
    };

    return docDefinition;
  }

  private additionalComment(form: FormGroup): any {
    if (form.getRawValue().additionalComment) {
      return {
        style: 'tableExample',
        table: {
          widths: ['auto', '*'],
          margin: [0, 5, 0, 0],
          body: [
            [
              { text: 'Informacje dodatkowe' },
              {
                text: `${form.value.additionalComment}`,
              },
            ],
          ],
        },
      };
    } else {
      return {};
    }
  }

  private recommendationToExamCambridge(form: FormGroup): any {
    if (form.getRawValue().recommendationToCambridgeExam) {
      return {
        text: 'Na podstawie grudniowej sesji egzaminacyjno-diagnostycznej wystawiamy wstępną rekomendację do podejścia do egzaminu Cambridge na koniec roku szkolnego.',
        style: 'recommendation',
      };
    } else {
      return {};
    }
  }

  private recommendationExamTitle(form: FormGroup): any {
    if (form.getRawValue().isExamRecommendation) {
      return {
        text: 'REKOMENDACJA EGZAMINACYJNA',
        fontSize: 10,
        bold: true,
        margin: [0, 5, 0, 2],
      };
    } else {
      return {};
    }
  }

  private examRecommendationToCambridge(form: FormGroup): any {
    if (form.getRawValue().isExamRecommendation) {
      return {
        margin: [0, 0, 0, 5],
        fontSize: 9,
        table: {
          widths: ['auto', '*'],
          body: [
            [
              {
                text: 'Rekomendacje egzaminacyjne zostaną przekazane po kolejnym próbnym teście Cambridge.',
              },
              {
                image: `${form.value.examRecommendationOptions === '1' ? this.checkmarkLogo : this.emptyImageLogo}`,
                width: 15,
                height: 15,
                alignment: 'center',
              },
            ],
            [
              {
                text: 'Nie rekomenduję wzięcia udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.',
              },
              {
                image: `${form.value.examRecommendationOptions === '2' ? this.checkmarkLogo : this.emptyImageLogo}`,
                width: 15,
                height: 15,
                alignment: 'center',
              },
            ],
            [
              {
                text:
                  'Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym. ' +
                  `${
                    form.value.examRecommendationResult
                      ? `Rekomenduję podejście do egzaminu: ${form.value.examRecommendationResult}`
                      : ''
                  }`,
              },
              {
                image: `${form.value.examRecommendationOptions === '3' ? this.checkmarkLogo : this.emptyImageLogo}`,
                width: 15,
                height: 15,
                alignment: 'center',
              },
            ],
          ],
        },
      };
    } else {
      return {};
    }
  }

  private createForm(): FormGroup {
    return new FormGroup({
      reportType: new FormControl(ReportType.TRIMESTER, Validators.required),
      studentName: new FormControl(null, Validators.required),
      name: new FormControl(null),
      sex: new FormControl(null, Validators.required),
      date: new FormControl(this.reportDate.prefill()),
      class: new FormControl(null),
      teachers: new FormControl(null),
      studentBookTitle: new FormControl(null),
      ownTitleStudentBook: new FormControl(null),
      ownEducationMaterial: new FormControl(false),
      course: new FormControl(null),
      realizedMaterial: new FormControl(null),

      avgMark: new FormControl(null),
      recommendationToCambridgeExam: new FormControl(null),
      frequency: new FormControl(null),
      lead: new FormControl(null),
      respect: new FormControl(null),
      focus: new FormControl(null),
      pronunciation: new FormControl(null, Validators.required),
      vocabulary: new FormControl(null, Validators.required),
      prepareToLecture: new FormControl(null, Validators.required),
      homeworks: new FormControl(null, Validators.required),
      involvement: new FormControl(null, Validators.required),
      behaviour: new FormControl(null, Validators.required),

      additionalComment: new FormControl(null),

      typeOfExam: new FormControl(null),

      listeningA1Array: new FormArray([]),
      writingAndReadingA1Array: new FormArray([]),
      speakingA1Array: new FormArray([]),

      listeningA2B1Array: new FormArray([]),
      readingA2B1Array: new FormArray([]),
      writingA2B1Array: new FormArray([]),
      speakingA2B1Array: new FormArray([]),

      listeningB2C1Array: new FormArray([]),
      readingB2C1Array: new FormArray([]),
      useOfEnglishB2C1Array: new FormArray([]),
      writingB2C1Array: new FormArray([]),
      speakingB2C1Array: new FormArray([]),

      comments: new FormArray([]),

      isExamRecommendation: new FormControl(false),
      examRecommendationAcceptCheckbox: new FormControl(false),
      examRecommendationNonCheckbox: new FormControl(false),
      examRecommendationResult: new FormControl(null),
      examRecommendation: new FormControl(''),
      examRecommendationOptions: new FormControl(null),

      learningRecommendations: new FormControl(null),
      recommendations: new FormArray([]),

      signature: new FormControl(null),
    });
  }
}
