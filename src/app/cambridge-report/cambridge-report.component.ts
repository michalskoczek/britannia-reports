import {
  ChangeDetectorRef,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  ChangeDetectionStrategy,
  Signal,
  signal,
  WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
// @ts-expect-error pdfmake
import pdfMake from 'pdfmake/build/pdfmake';
// @ts-expect-error pdfFonts
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { classes, teachers, courses } from '../shared/select-values';
import { Marks, marks } from '../shared/marks';
import {
  additionalExamInformations,
  examsRecommendations,
  examsSelect,
  learningRecommendations,
  resultOfExam,
} from '../shared/exams';
import { image } from '../shared/images-base64';
import { GenerateTableA1 } from '../helper/cambridge/static-function/generate-table-A1';
import { GenerateTableA2B1 } from '../helper/cambridge/static-function/generate-table-A2-B1';
import { GenerateTableB2C1 } from '../helper/cambridge/static-function/generate-table-B2-C1';
import { ExamTypes } from '../shared/enum/exam-type.enum';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { ExamTermRowsComponent } from './exam-term-rows/exam-term-rows.component';
import { ButtonComponent } from '../shared/components/button/button.component';
import { DateComponent } from '../shared/components/form/date/date.component';
import { InputTextComponent } from '../shared/components/form/input-text/input-text.component';
import { SelectComponent } from '../shared/components/form/select/select.component';
import { SelectOptions } from '../shared/components/form/select/select-options';
import { ChipsComponent } from '../shared/components/form/chips/chips.component';
import { ChoiceCardOption, ChoiceCardsComponent } from '../shared/components/form/choice-cards/choice-cards.component';
import { ReportSectionComponent } from '../shared/components/form/report-section/report-section.component';
import { ReportContextComponent } from '../shared/components/form/report-context/report-context.component';
import { StudentPickerComponent } from '../students/student-picker/student-picker.component';
import { TODAY } from '../shared/today';
import { proposeDecision } from '../helper/cambridge/propose-decision';
import { testCountKey } from '../helper/cambridge/test-count-key';
import { StudentIdentity } from '../model/student.interface';
import { STUDENT_IDENTITY_DEFAULTS } from '../students/student-domain';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ConfirmDialogComponent, ConfirmDialogData } from '../templates/confirm-dialog/confirm-dialog.component';
import { CambridgeTemplateFields } from '../model/report-template.interface';
import { CAMBRIDGE_TEMPLATE_DEFAULTS } from '../templates/template-domain';
import { TemplatePanelComponent } from '../templates/template-panel/template-panel.component';
import { ReportDate } from '../helper/report-date/report-date';
import { toCalendarDate, toControlDate } from '../helper/templates/calendar-date';
import {
  CambridgeExamArrayName,
  CambridgeExamTermValue,
  CambridgePdfDocument,
  CambridgeReportValue,
} from '../model/cambridge-import.interface';
import { CambridgeGroup } from './group/cambridge-group';
import { NgTemplateOutlet } from '@angular/common';
import { CsvUploadComponent, LoadedCambridgeFile } from './group/csv-upload/csv-upload.component';
import { CambridgeGroupOverviewComponent } from './group/cambridge-group-overview/cambridge-group-overview.component';
import { emptyCambridgeReport } from '../helper/cambridge/csv/read-cambridge-csv';
import { UnsavedCopy } from '../shell/unsaved-report.service';
import { firstValueFrom } from 'rxjs';
import { PdfDownload, PdfDownloadService } from '../shell/pdf-download.service';
import { PdfPreviewService } from '../shell/pdf-preview.service';
import { LayoutService } from '../shared/services/layout.service';

pdfMake.vfs = pdfFonts.vfs;

/** One skill of an exam type: the `FormArray` its tests live in and the heading its card shows. */
export interface ExamSkill {
  arrayName: string;
  headingKey: string;
}

/**
 * The skills of each exam family, in the order the old template showed them. Control names are
 * quoted from the form model; the contract spec in `cambridge-report.component.spec.ts` holds them.
 */
const A1_SKILLS: readonly ExamSkill[] = [
  { arrayName: 'listeningA1Array', headingKey: 'Słuchanie' },
  { arrayName: 'writingAndReadingA1Array', headingKey: 'Czytanie i Pisanie' },
  { arrayName: 'speakingA1Array', headingKey: 'Mówienie' },
];

const A2B1_SKILLS: readonly ExamSkill[] = [
  { arrayName: 'listeningA2B1Array', headingKey: 'Słuchanie' },
  { arrayName: 'readingA2B1Array', headingKey: 'Czytanie' },
  { arrayName: 'writingA2B1Array', headingKey: 'Pisanie' },
  { arrayName: 'speakingA2B1Array', headingKey: 'Mówienie' },
];

const B2C1_SKILLS: readonly ExamSkill[] = [
  { arrayName: 'listeningB2C1Array', headingKey: 'Listening' },
  { arrayName: 'readingB2C1Array', headingKey: 'Reading' },
  { arrayName: 'useOfEnglishB2C1Array', headingKey: 'Use of English' },
  { arrayName: 'writingB2C1Array', headingKey: 'Writing' },
  { arrayName: 'speakingB2C1Array', headingKey: 'Speaking' },
];

/** The skills an exam type is tested in; none while no type is chosen. */
export const examSkillsFor = (typeOfExam: string | null | undefined): readonly ExamSkill[] => {
  switch (typeOfExam) {
    case ExamTypes.STARTERS:
    case ExamTypes.MOVERS:
    case ExamTypes.FLYERS:
      return A1_SKILLS;
    case ExamTypes.A2_KEY:
    case ExamTypes.B1_PRELIMINARY:
      return A2B1_SKILLS;
    case ExamTypes.B2_FIRST:
    case ExamTypes.C1_ADVANCED:
      return B2C1_SKILLS;
    default:
      return [];
  }
};

/** Every skill array of the form, the three families together. */
const ALL_EXAM_ARRAYS: readonly CambridgeExamArrayName[] = [...A1_SKILLS, ...A2B1_SKILLS, ...B2C1_SKILLS].map(
  (skill: ExamSkill) => skill.arrayName as CambridgeExamArrayName
);

/** The three recommendation cards. Values are what the old radios wrote and the PDF reads. */
export const RECOMMENDATION_NEXT_TEST = '1';
export const RECOMMENDATION_NOT_THIS_YEAR = '2';
export const RECOMMENDATION_TAKE_EXAM = '3';

/** The prompt before a file replaces a single report the teacher has typed into. */
const IMPORT_REPLACES_COPY: UnsavedCopy = {
  titleKey: 'cambridgeGroup.replace.title',
  messageKey: 'cambridgeGroup.replace.message',
  stayKey: 'cambridgeGroup.replace.cancel',
  leaveKey: 'cambridgeGroup.replace.confirm',
};

/**
 * The leave prompt while a group is open (S-15): what is lost is the whole group's review, not one
 * report. The shell reads it through `unsavedCopy`; "close group" asks with it too.
 */
export const CAMBRIDGE_GROUP_LEAVE_COPY: UnsavedCopy = {
  titleKey: 'cambridgeGroup.leave.title',
  messageKey: 'cambridgeGroup.leave.message',
  stayKey: 'cambridgeGroup.leave.stay',
  leaveKey: 'cambridgeGroup.leave.leave',
};

/**
 * Every required control, in form order, with the label the form shows for it. While one is invalid the
 * PDF cannot be downloaded, and "Generuj PDF" names it (FR-023 amendment, 2026-12-16; S-20).
 */
const REQUIRED_FOR_PDF: readonly { control: string; label: string }[] = [
  { control: 'studentName', label: 'nameAndLastNameStudent' },
];

/** The short label a collapsed "Exam recommendations" shows for each card. */
const RECOMMENDATION_SUMMARY_KEYS: Record<string, string> = {
  [RECOMMENDATION_NEXT_TEST]: 'cambridgeForm.summary.recommendationNextTest',
  [RECOMMENDATION_NOT_THIS_YEAR]: 'cambridgeForm.summary.recommendationNotThisYear',
  [RECOMMENDATION_TAKE_EXAM]: 'cambridgeForm.summary.recommendationTakeExam',
};

/** The pieces of a collapsed section's summary, joined; empty pieces are left out. */
const joinSummary = (parts: (string | null | undefined)[]): string =>
  parts.filter((part: string | null | undefined): part is string => !!part && part.trim() !== '').join(' · ');

/**
 * The `date` control as a native `Date`: a `Moment` in the browser (the app's moment adapter), a
 * `Date` under Karma (the specs' native adapter). `Moment` is duck-typed, as in the year-end form.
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

@Component({
  selector: 'app-cambridge-report',
  templateUrl: './cambridge-report.component.html',
  styleUrls: ['./cambridge-report.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    MatIcon,
    MatTooltip,
    ExamTermRowsComponent,
    ButtonComponent,
    InputTextComponent,
    SelectComponent,
    DateComponent,
    ChipsComponent,
    ChoiceCardsComponent,
    ReportSectionComponent,
    ReportContextComponent,
    StudentPickerComponent,
    TemplatePanelComponent,
    NgTemplateOutlet,
    CsvUploadComponent,
    CambridgeGroupOverviewComponent,
  ],
})
export class CambridgeReportComponent implements OnInit {
  private cd = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly today: () => Date = inject(TODAY);

  /** Today's date for an empty report date, in the form and in the PDF. */
  private readonly reportDate = new ReportDate(this.today);

  private readonly dialog = inject(MatDialog);
  private readonly pdfPreview = inject(PdfPreviewService);
  private readonly pdfDownload = inject(PdfDownloadService);

  /** On a phone the round button in the row with the report's name replaces this report's own. */
  protected readonly isPhone: Signal<boolean> = inject(LayoutService).isPhone;
  private readonly translate = inject(TranslateService);
  private readonly lang = toSignal(this.translate.onLangChange);

  title = 'britannia-reports';

  public form!: FormGroup;

  public readonly classes: { label: string; value: string }[] = classes;
  public readonly teachers: string[] = teachers;
  public readonly courses: string[] = courses;
  public readonly marks: Marks[] = marks;

  public readonly resultOfExam: string[] = resultOfExam;
  public readonly examsSelect: string[] = examsSelect;

  public readonly examsRecommendations: string[] = examsRecommendations;

  public learningRecommendations: string[] = learningRecommendations;

  /**
   * The exam type the teacher picks. Outside `form`, because only the teacher's choice starts the
   * results over (`onExamTypeChoice`); a write to `typeOfExam` from anywhere else — the PDF-fidelity
   * fixtures, later templates (S-14) and the CSV import (S-15) — must keep the rows it wrote. The
   * maximal fixture adds its rows before it patches the type, so a reset keyed on `typeOfExam` would
   * cut them. Kept in step with `typeOfExam` by `ngOnInit`.
   */
  public readonly examTypeChoice: FormControl<string | null> = new FormControl<string | null>(null);

  /** `typeOfExam`, kept current from its `valueChanges`; which skill cards render follows it. */
  private readonly typeOfExamValue: WritableSignal<string | null> = signal<string | null>(null);

  /** The skills of the chosen exam type, one card each; none while no type is chosen. */
  public readonly selectedExamGroup: Signal<readonly ExamSkill[]> = computed(() =>
    examSkillsFor(this.typeOfExamValue())
  );

  private readonly identityFields: WritableSignal<StudentIdentity> = signal<StudentIdentity>({
    ...STUDENT_IDENTITY_DEFAULTS,
  });

  /**
   * What `app-student-picker` reads as `currentIdentity`, kept current from `form.valueChanges`.
   * A signal because `currentIdentity` is a signal input.
   */
  public readonly studentIdentity: Signal<StudentIdentity> = this.identityFields.asReadonly();

  private readonly domainFields: WritableSignal<CambridgeTemplateFields> = signal<CambridgeTemplateFields>({
    ...CAMBRIDGE_TEMPLATE_DEFAULTS,
  });

  /**
   * What `app-template-panel` reads as `currentFields` — the left-hand side of the FR-011 diff, kept
   * current from `form.valueChanges`. A signal because `currentFields` is a signal input.
   */
  public readonly templateFields: Signal<CambridgeTemplateFields> = this.domainFields.asReadonly();

  /** The template the report follows, as the panel names it; shown in the collapsed context line. */
  protected readonly appliedTemplateName: WritableSignal<string> = signal('');

  /**
   * Whether the identity fields (full name, class) under the context strip are on screen. Open on a
   * blank form and after a pick too (owner's decision 2026-12-14); only the toggle closes it.
   */
  public readonly identityOpen: WritableSignal<boolean> = signal(true);

  /**
   * The group uploaded from a CSV file (S-15), or `null` for a single report. While a group is open
   * the strip shows neither the picker nor the template panel, and a skipped student has no
   * "Generuj PDF".
   */
  public readonly group: WritableSignal<CambridgeGroup | null> = signal<CambridgeGroup | null>(null);

  /** What an open group shows below 1024 px; bound to the overview, back to the list for each new group. */
  protected readonly groupView: WritableSignal<'list' | 'detail'> = signal<'list' | 'detail'>('list');

  /**
   * The wording of the shell's leave prompt, when this report has its own: an open group's. `null`
   * keeps the report's default wording. A group keeps the form dirty, so every leave asks.
   */
  public readonly unsavedCopy: Signal<UnsavedCopy | null> = computed(() =>
    this.group() ? CAMBRIDGE_GROUP_LEAVE_COPY : null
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
      classKey: classes.find((item: { label: string; value: string }) => item.value === value['class'])?.label ?? '',
    };
  });

  protected readonly basicSummary = computed(() => {
    const value: Record<string, any> = this.formValue();
    const date: Date | null = toNativeDate(value['date']);

    return {
      date: date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('pl-PL') : '',
      course: (value['course'] as string | null) ?? '',
      teachers: ((value['teachers'] as string[] | null) ?? []).join(', '),
    };
  });

  /** `examType` is empty while no type is chosen; the template then shows "no exam type". */
  protected readonly resultsSummary = computed(() => {
    const value: Record<string, any> = this.formValue();
    const typeOfExam: string | null = (value['typeOfExam'] as string | null) ?? null;

    return {
      examType: typeOfExam ? typeOfExam.replace(/^Cambridge /, '') : '',
      testCount: examSkillsFor(typeOfExam).reduce(
        (count: number, skill: ExamSkill) => count + ((value[skill.arrayName] as unknown[] | undefined)?.length ?? 0),
        0
      ),
    };
  });

  protected readonly recommendationSummaryKey: Signal<string> = computed(
    () => RECOMMENDATION_SUMMARY_KEYS[this.formValue()['examRecommendationOptions'] as string] ?? ''
  );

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

  /**
   * What the live preview shows (S-20): the definition `generatePDF` downloads, for the current form.
   * Registered only for a single report; an open group has no preview (owner's decision 2026-12-16).
   */
  private readonly previewDefinition: Signal<unknown> = computed(() => {
    this.formValue();

    return this.pdfDefinition(this.form);
  });

  /**
   * "Generuj PDF" on a phone, in the row with the report's name: the same download and the same gate.
   * An open group offers it for the student on screen only: never over the list, never for a skipped one.
   */
  private readonly phoneDownload: Signal<PdfDownload | null> = computed(() => {
    this.formValue();
    this.lang();

    const group: CambridgeGroup | null = this.group();

    if (group && (this.groupView() === 'list' || group.selectedSkipped())) {
      return null;
    }

    return {
      disabled: this.form.invalid,
      missingMessage: this.missingForPdf().length
        ? (this.translate.instant('cambridgeForm.missingForPdf', { fields: this.missingForPdfLabels() }) as string)
        : '',
      download: () => this.generatePDF(this.form),
    };
  });

  /**
   * The exam select under the third card. Read from `formValue`, not from the control, so a write that
   * is not a click in this template (a template applied by S-14) still shows it under `OnPush`.
   */
  protected readonly showsRecommendedExam: Signal<boolean> = computed(
    () => this.formValue()['examRecommendationOptions'] === RECOMMENDATION_TAKE_EXAM
  );

  protected readonly testCountKey = testCountKey;

  /** The exam type as chips: the value is the full name the PDF prints, the label drops "Cambridge ". */
  protected readonly examTypeOptions: SelectOptions<string>[] = examsSelect.map((exam: string) => ({
    label: exam.replace(/^Cambridge /, ''),
    value: exam,
  }));

  /**
   * The three recommendation cards. Values and labels are exactly the ones the radio buttons carried,
   * so `examRecommendationOptions` and the PDF see no change.
   */
  protected readonly recommendationCards: ChoiceCardOption[] = [
    {
      label: 'Rekomendacje egzaminacyjne zostaną przekazane po kolejnym próbnym teście Cambridge.',
      value: RECOMMENDATION_NEXT_TEST,
    },
    {
      label: 'Nie rekomenduję wzięcia udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.',
      value: RECOMMENDATION_NOT_THIS_YEAR,
    },
    {
      label: 'Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.',
      value: RECOMMENDATION_TAKE_EXAM,
    },
  ];

  private readonly additionalExamInformations: string[] = additionalExamInformations;
  private readonly imageLogo: string = image;
  private readonly checkmarkLogo: string =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAAAXNSR0IArs4c6QAAAv5JREFUaEPtmDmrFEEUhb8Hboio4C4q4gauKGaCkRsGgmjimoggLoFiZmAomIhooGIgZiIugQgKLmiouP0C/4Br7NrnUSXz+k1P3dvT7fTAVDYzp6rOuffUrVszRJ+PoT7nz0BArzM4yMAgA+kITAfuAeuAE8DN1ilNt9AM4EkmYE0g/Qc4BlyNIposQOSfAqtzSZKIo8A1fd9UAUXko5bfwCHZqYkCZobIr0ocj1/AwaYJEPlnwMr02R5GfGqSgFmB/AojecGeN0WA1Tat2j4Am5sgwGsbiRgm3wQLyTYqlVbPjyDf6zJaxvP/It/ri6wS8kUZWAScAz4CZ4Efjqpggc5V9QCWWcAB8z54/nN+Tv4QrwceAoqQxl1gD/DTsVkn6OzgeU+pHGWbomZuU+j6JucY3AH2ViBC5HVJLXcEQ5HfompTNCdmYD9wAxhbALwN7AN0fZcZ84JtljgmF9omn4HjwGVDYyeBh7NzoUbKM8qQfxc8/yW1kTLwHcjbpmjedeAIoJbWMuaHyC+2gAPGTF54CbgP7HRscAVQ1lIiFgTPe8i/DZ5PRj7ylYCJwKOsOmx0iLgEnOwgokzkTZ7Pc4yHeEoobyqj1nExs9+pNuAykS9FPlooctDj+QXgqdEXgNMtIkRel5QuQ+soTT4vQJ91S74EPL49D5wBlgYrLrQyB94Ez391zBkBbddOi4BEyMfW8Q2YBIyxTqiCfLsMxP0VTdlpjoOQB6pSqRt2VG/jWaSTAP2mvzPk52neRRN4V51P7Z16ka0NIqamFjL+Xin5VAYipw3A4+BxI8+2sMrJWwUIp/fnA2BCSQXuG9a6T8pCrevsANRaj7MuHnCvga3Zza1KVfnwCNDm20PvNN7IpLbIx/29AjRPjZ/eB0Vvh7j2K2BbXZHvRoDm7gJudRBRe+S7FdBJxH8j76lCRZbfHTIRWwj1Njqw5n7eeJYKYWXOQH4x2Umttf49OBBeeN3yMs+vQoB5szqAAwF1RNWz5iADnmjVge37DPwFRASGR52JQuMAAAAASUVORK5CYII=';

  private readonly emptyImageLogo: string =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFoAAABICAIAAAD51HXFAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAACOSURBVHhe7dAxAQAwEAOh+jedrn8eQAJvHDpCR+gIHaEjdISO0BE6QkfoCB2hI3SEjtAROkJH6AgdoSN0hI7QETpCR+gIHaEjdISO0BE6QkfoCB2hI3SEjtAROkJH6AgdoSN0hI7QETpCR+gIHaEjdISO0BE6QkfoCB2hI3SEjtAROkJH6AgdoSN0hI5j+48/qHbII7vkAAAAAElFTkSuQmCC';

  ngOnInit(): void {
    this.form = this.createForm();
    this.identityFields.set(this.collectStudentIdentity());
    this.domainFields.set(this.collectTemplateFields());
    this.formValue.set(this.form.value);
    this.identityOpen.set(this.studentNameMissing());

    this.pdfPreview.register(this.previewDefinition);
    this.destroyRef.onDestroy(() => this.pdfPreview.clear(this.previewDefinition));
    this.pdfDownload.register(this.phoneDownload);
    this.destroyRef.onDestroy(() => this.pdfDownload.clear(this.phoneDownload));

    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.identityFields.set(this.collectStudentIdentity());
      this.domainFields.set(this.collectTemplateFields());
      this.formValue.set(this.form.value);
      // An open group follows the selected student's values, so its warnings clear as fields are filled (S-22).
      this.group()?.trackSelected(this.readReport());
    });

    this.form.controls['typeOfExam'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((typeOfExam: string | null) => {
        this.typeOfExamValue.set(typeOfExam);
        this.examTypeChoice.setValue(typeOfExam, { emitEvent: false });
      });

    this.examTypeChoice.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((typeOfExam: string | null) => this.onExamTypeChoice(typeOfExam));

    // The old radios' handlers cleared the chosen exam when "next test" or "not this year" was picked.
    this.form.controls['examRecommendationOptions'].valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((option: string | null) => {
        if (option === RECOMMENDATION_NEXT_TEST || option === RECOMMENDATION_NOT_THIS_YEAR) {
          this.form.controls['examRecommendationResult'].setValue(null);
        }
      });
  }

  /**
   * Who the report is about, as the picker compares it (FR-024). This form shows only the full name
   * and the class, so `name` and `sex` are handed over at their defaults: `diffIdentity` never
   * reports a field still at its default, and a pick never writes them. `class` is the plain string
   * of a `classes` option, as the roster stores it.
   */
  public collectStudentIdentity(): StudentIdentity {
    const value = this.form.getRawValue();

    return {
      studentName: (value.studentName as string | null) ?? STUDENT_IDENTITY_DEFAULTS.studentName,
      name: null,
      sex: null,
      class: (value.class as string | null) ?? null,
    };
  }

  /**
   * Writes a picked student into `studentName` and `class` only (FR-024); `name`, `sex` and every
   * other control stay untouched. A class this form does not know becomes `null`.
   */
  public applyStudentIdentity(identity: StudentIdentity): void {
    const nextClass: string | null = this.classes.some(
      (item: { label: string; value: string }) => item.value === identity.class
    )
      ? identity.class
      : null;

    this.form.controls['studentName'].setValue(identity.studentName);
    this.form.controls['class'].setValue(nextClass);
  }

  /** Reads the Cambridge template domain out of `form` (FR-021); no identity or test is read. */
  public collectTemplateFields(): CambridgeTemplateFields {
    const value = this.form.getRawValue();

    return {
      date: toCalendarDate(this.reportDate.chosen(value.date)),
      course: (value.course as string | null) ?? null,
      teachers: (value.teachers as string[] | null) ?? null,
      signature: (value.signature as string | null) ?? null,
      typeOfExam: (value.typeOfExam as string | null) ?? null,
    };
  }

  /**
   * Writes a template payload into `form` (FR-021): the four plain fields first, then the exam type.
   *
   * An exam type equal to the form's touches no row. A different one starts the tests over exactly as
   * a chip click does (every skill array cleared, one test per skill of the new type, none for no
   * type), but without the chips' own dialog: the panel's confirmation has already listed a filled
   * exam type that changes, so a second question would ask the same thing twice. Writing
   * `typeOfExam` moves the chips (`examTypeChoice`) through its subscription.
   */
  public applyTemplateFields(fields: CambridgeTemplateFields): void {
    this.form.patchValue({
      date: this.reportDate.orPrefill(toControlDate(fields.date)),
      course: fields.course,
      teachers: fields.teachers,
      signature: fields.signature,
    });

    if (fields.typeOfExam !== ((this.form.controls['typeOfExam'].value as string | null) ?? null)) {
      this.reseedExamType(fields.typeOfExam);
    }
  }

  /**
   * Replaces everything the form holds with one student's report (S-15). The order is the seam:
   *
   * 1. Every skill array, the comments and the recommendations are cleared and get one row per stored
   *    row, through `addNextExamTerm`, because `patchValue` fills rows but never creates them.
   * 2. Each test row is written as `date`, `score`, `result`, in that key order: the score proposes a
   *    decision (`createExamTerm`), and the recorded decision written after it wins.
   * 3. `typeOfExam` is written as a value, never through `examTypeChoice`, so no row is reset and no
   *    dialog asks.
   * 4. The recommendation option is written before the recommended exam: options 1 and 2 clear it.
   *
   * A report without a date leaves the field empty and prints today's (#163). It is not filled in here: the
   * file's warning says the field was left empty, and the group would take today for the student's own date.
   *
   * The form is then marked dirty: an open group always asks before it is left.
   */
  public writeReport(report: CambridgeReportValue): void {
    ALL_EXAM_ARRAYS.forEach((arrayName: CambridgeExamArrayName) => {
      (this.form.get(arrayName) as FormArray).clear();
      report[arrayName].forEach(() => this.addNextExamTerm(arrayName));
    });

    this.comments.clear();
    report.comments.forEach(() => this.comments.push(new FormControl(null)));
    this.recommendations.clear();
    report.recommendations.forEach(() => this.recommendations.push(new FormControl(null)));

    const { examRecommendationOptions, examRecommendationResult, ...rest } = report;
    const tests: Partial<Record<CambridgeExamArrayName, CambridgeExamTermValue[]>> = {};

    ALL_EXAM_ARRAYS.forEach((arrayName: CambridgeExamArrayName) => {
      tests[arrayName] = report[arrayName].map((term: CambridgeExamTermValue) => ({
        date: term.date,
        score: term.score,
        result: term.result,
      }));
    });

    this.form.patchValue({ ...rest, ...tests });
    this.form.controls['examRecommendationOptions'].setValue(examRecommendationOptions);
    this.form.controls['examRecommendationResult'].setValue(examRecommendationResult);

    this.form.markAsDirty();
  }

  /**
   * The whole report the form holds, as `writeReport` takes it back. Dates are native `Date`s: the
   * datepicker holds a `Moment` in the browser.
   */
  public readReport(): CambridgeReportValue {
    const value = this.form.getRawValue() as CambridgeReportValue;
    const report: CambridgeReportValue = { ...value, date: toNativeDate(value.date) };

    ALL_EXAM_ARRAYS.forEach((arrayName: CambridgeExamArrayName) => {
      report[arrayName] = value[arrayName].map((term: CambridgeExamTermValue) => ({
        ...term,
        date: toNativeDate(term.date),
      }));
    });

    return report;
  }

  /**
   * A file was read (S-15). A single report the teacher has typed into is replaced only after a
   * confirmation; a blank or untouched one is replaced at once.
   */
  public async onFileLoaded(file: LoadedCambridgeFile): Promise<void> {
    if (this.form.dirty && !(await this.confirm(IMPORT_REPLACES_COPY))) {
      return;
    }

    this.openGroup(file);
  }

  /** Opens the group and shows its first student in the form. */
  public openGroup(file: LoadedCambridgeFile): void {
    const group = new CambridgeGroup(file.fileName, file.students);

    this.appliedTemplateName.set('');
    this.pdfPreview.clear(this.previewDefinition);
    this.groupView.set('list');
    this.group.set(group);
    group.connect(this);
  }

  /**
   * "Close group": asks as leaving does, then drops the group and returns to a blank single report.
   * Resolves `true` when the group was closed.
   */
  public async closeGroup(): Promise<boolean> {
    if (!(await this.confirm(CAMBRIDGE_GROUP_LEAVE_COPY))) {
      return false;
    }

    this.group.set(null);
    this.writeReport({ ...emptyCambridgeReport(), date: this.reportDate.prefill() });
    this.form.markAsPristine();
    this.pdfPreview.register(this.previewDefinition);
    this.identityOpen.set(true);

    return true;
  }

  private async confirm(copy: UnsavedCopy): Promise<boolean> {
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

    // Escape and a backdrop click close with `undefined`, which keeps everything like "stay".
    return (await firstValueFrom(dialogRef.afterClosed())) === true;
  }

  public toggleIdentity(): void {
    this.identityOpen.update((open: boolean) => !open);
  }

  private studentNameMissing(): boolean {
    return ((this.form.controls['studentName'].value as string | null) ?? '').trim() === '';
  }

  /**
   * The teacher chose an exam type: the results start over with one test per skill of that type.
   * When a test already holds a score or a decision, the teacher is asked first (owner decision
   * 2026-12-10, after the review: the chips are radios, so arrow keys alone would wipe the results);
   * a refusal puts the previous type back on the chips and keeps every test. Dates do not count,
   * because the app fills them itself.
   */
  private onExamTypeChoice(typeOfExam: string | null): void {
    if (!this.anyTestFilled()) {
      this.startExamTypeOver(typeOfExam);
      return;
    }

    const dialogRef: MatDialogRef<ConfirmDialogComponent, boolean> = this.dialog.open<
      ConfirmDialogComponent,
      ConfirmDialogData,
      boolean
    >(ConfirmDialogComponent, {
      data: {
        titleKey: 'cambridgeForm.resetTests.title',
        messageKey: 'cambridgeForm.resetTests.message',
        confirmKey: 'cambridgeForm.resetTests.confirm',
        cancelKey: 'cambridgeForm.resetTests.cancel',
        confirmVariant: 'danger',
      },
      width: '480px',
    });

    // Escape and a backdrop click close with `undefined`, which keeps the tests like "cancel".
    dialogRef.afterClosed().subscribe((confirmed: boolean | undefined) => {
      if (confirmed === true) {
        this.startExamTypeOver(typeOfExam);
      } else {
        this.examTypeChoice.setValue(this.form.controls['typeOfExam'].value, { emitEvent: false });
      }
    });
  }

  private anyTestFilled(): boolean {
    return ALL_EXAM_ARRAYS.some((arrayName: string) =>
      (this.form.get(arrayName) as FormArray).controls.some((term) => {
        const { score, result } = (term as FormGroup).value as { score: unknown; result: unknown };
        return (score !== null && score !== '') || (result !== null && result !== '');
      })
    );
  }

  /**
   * Clears every skill array, so rows of another type cannot linger in the form, and seeds one test
   * per skill dated today (FR-028). Marked dirty because the choice is a control outside `form`, and
   * the unsaved-report prompt reads `dirty`.
   */
  private startExamTypeOver(typeOfExam: string | null): void {
    this.reseedExamType(typeOfExam);

    this.form.markAsDirty();
  }

  /**
   * The start-over itself, shared by the chips and a template apply. Not marked dirty here: a template
   * inserted by one click does not count as typing for the unsaved-report prompt.
   */
  private reseedExamType(typeOfExam: string | null): void {
    this.form.controls['typeOfExam'].setValue(typeOfExam);

    ALL_EXAM_ARRAYS.forEach((arrayName: string) => (this.form.get(arrayName) as FormArray).clear());
    examSkillsFor(typeOfExam).forEach((skill: ExamSkill) => this.addNextExamTerm(skill.arrayName));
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

  public addNextComment(): void {
    this.comments.push(new FormControl(null));
    this.cd.detectChanges();
  }

  public onRemoveComment(index: number): void {
    this.comments.removeAt(index);
  }

  public addNextExamTerm(nameOfArray: string): void {
    const arr = this.form.get(nameOfArray) as FormArray;
    arr.push(this.createExamTerm());
  }

  /**
   * One test row, dated today (FR-028), whose decision follows its score (FR-027). The only place a
   * row is built, so every row is wired.
   *
   * The decision is rewritten only while it still holds what the previous score proposed (or
   * nothing): a decision the teacher picked by hand stays when the score changes again. A score that
   * becomes empty or leaves 0–100 therefore clears a proposed decision and keeps a hand-picked one.
   * `patchValue` writes `date`, `score`, `result` in key order, so a recorded `result` written after
   * its `score` wins over the proposal — the PDF-fidelity fixtures rely on that.
   */
  private createExamTerm(): FormGroup {
    const score = new FormControl<number | string | null>(null);
    const result = new FormControl<string | null>(null);
    let previousScore: number | string | null = score.value;

    score.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((nextScore: number | string | null) => {
      const previousProposal: string | null = proposeDecision(previousScore);
      previousScore = nextScore;

      if (result.value === null || result.value === previousProposal) {
        result.setValue(proposeDecision(nextScore));
      }
    });

    return new FormGroup({
      date: new FormControl<Date | null>(this.today()),
      score,
      result,
    });
  }

  public onRemoveExamTerm(index: number, nameOfArray: string): void {
    const control = this.form.controls[nameOfArray] as FormArray;
    control.removeAt(index);
  }

  /** Builds the report's PDF and downloads it. */
  public generatePDF(form: FormGroup): void {
    const { definition, fileName }: CambridgePdfDocument = this.pdfDocument(form);

    pdfMake.createPdf(definition).download(fileName);
  }

  /**
   * The group's seam (S-16): the PDF of the student the form shows, or `null` when the form is
   * invalid (a student without a name gets no PDF).
   */
  public buildPdf(): CambridgePdfDocument | null {
    return this.form.valid ? this.pdfDocument(this.form) : null;
  }

  /**
   * The one PDF builder of the Cambridge report (S-16): the pdfmake definition and the file name
   * (without `.pdf`) of the report `form` holds. The single "Generuj PDF" and the group download
   * both print through it.
   */
  public pdfDocument(form: FormGroup): CambridgePdfDocument {
    const fileName: string = form.value.studentName.split(' ').join('-') + '_cambridge_report';

    return { definition: this.pdfDefinition(form), fileName };
  }

  /**
   * The pdfmake definition of the report `form` holds, without the file name, so the live preview
   * (S-20) can build it from any state the form can be in, a blank one included.
   */
  public pdfDefinition(form: FormGroup): unknown {
    const date: string = this.reportDate.print(form.value.date);

    const commentsArray: string[] = [];
    form.value.comments.forEach((comment: string) => commentsArray.push(comment));

    const recommendationsArray: string[] = [];
    form.value.recommendations.forEach((comment: string) => recommendationsArray.push(comment));

    const getMaxTerms = (...arrays: any[][]): number => Math.max(0, ...arrays.map((a) => a.length));

    const chooseTableOfExam = () => {
      const v = form.value;

      if (
        v.typeOfExam === ExamTypes.STARTERS ||
        v.typeOfExam === ExamTypes.MOVERS ||
        v.typeOfExam === ExamTypes.FLYERS
      ) {
        const maxTerms = getMaxTerms(v.listeningA1Array, v.writingAndReadingA1Array, v.speakingA1Array);

        if (maxTerms === 0) return [];

        return GenerateTableA1.generateTable(form, maxTerms);
      }

      if (v.typeOfExam === ExamTypes.A2_KEY || v.typeOfExam === ExamTypes.B1_PRELIMINARY) {
        const maxTerms = getMaxTerms(v.listeningA2B1Array, v.readingA2B1Array, v.writingA2B1Array, v.speakingA2B1Array);

        if (maxTerms === 0) return [];

        return GenerateTableA2B1.generateTable(form, maxTerms);
      }

      if (v.typeOfExam === ExamTypes.B2_FIRST || v.typeOfExam === ExamTypes.C1_ADVANCED) {
        const maxTerms = getMaxTerms(
          v.listeningB2C1Array,
          v.readingB2C1Array,
          v.useOfEnglishB2C1Array,
          v.writingB2C1Array,
          v.speakingB2C1Array
        );

        if (maxTerms === 0) return [];

        return GenerateTableB2C1.generateTable(form, maxTerms);
      }

      return [];
    };

    const addSpaceAfterTeacher = (teachers: string[]) => {
      if (!teachers) return;

      return teachers.join(', ');
    };

    const docDefinition: any = {
      content: [
        {
          text: 'RAPORT Z PRZEPROWADZENIA PRÓBNEGO EGZAMINU CAMBRIDGE',
          style: 'title',
          alignment: 'left',
        },
        {
          columns: [
            {
              stack: [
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
                { text: `${form.value.class ? form.value.class : undefined}` },
              ],
              [
                { text: 'Lektor', style: 'tableHeader' },
                { text: `${addSpaceAfterTeacher(form.value.teachers)}` },
                { text: 'Kurs', style: 'tableHeader' },
                {
                  text: `${form.value.course ? form.value.course : undefined}`,
                },
              ],
            ],
          },
        },
        {
          text: 'Poziom biegłości',
          style: 'header',
          margin: [0, 10, 0, 5],
        },
        {
          text:
            'Zależy nam na tym, by jak najwcześniej diagnozować poziom umiejętności dzieci, by jak najszybciej łączyć je w grupy według poziomu ich umiejętności, by mogły rozwijać się językowo w swoim tempie i jak najpełniej korzystać z lekcji. Jak co roku została przeprowadzona diagnoza poziomu języka naszych uczniów według Europejskiego Systemu Kształcenia Językowego z wykorzystaniem próbnych egzaminów Cambridge. \n' +
            '\n' +
            'Testy Cambridge dla dzieci to testy przekrojowe, diagnostyczne - nie można ich nie zdać, mają wskazać poziom biegłości językowej. Ważne są procenty. Uznajemy, że uczeń wskoczył na dany poziom biegłości, jeśli uzyskał minimum 60%. Jednak, by stwierdzić, że uczeń faktycznie osiągnął dany poziom językowy i może przystąpić do oficjalnego egzaminu Cambridge, powinien osiągnąć on ok. 80% z testów próbnych. Na testach próbnych diagnozujemy umiejętności Słuchania oraz Czytania i Pisania. Na egzaminie jest też Mówienie, co ćwiczymy i sprawdzamy na bieżąco.',
          fontSize: 9,
        },
        {
          text: ['Rodzaj egzaminu: ', form.value.typeOfExam],
          margin: [0, 10, 0, 0],
          style: 'header',
        },
        chooseTableOfExam(),
        this.commentAfterExaResults(form),
        {
          text: 'REKOMENDACJA EGZAMINACYJNA',
          style: 'header',
          margin: [0, 5, 0, 2],
        },
        {
          style: 'tableExample',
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
        },
        {
          text: 'Dodatkowe informacje egzaminacyjne',
          style: 'header',
          margin: [0, 5, 0, 5],
        },
        {
          // A copy: pdfmake replaces the items of the list it renders, and the next definition the
          // preview copies must not carry them (S-20)
          ul: [...this.additionalExamInformations],
          fontSize: 9,
        },
        {
          text: form.value.signature,
          margin: [0, 10, 0, 0],
          fontSize: 10,
          alignment: 'right',
        },
      ],
      styles: {
        tableHeader: {
          fontSize: 10,
          bold: true,
        },
        tableExample: {
          margin: [0, 5, 0, 2],
          fontSize: 10,
        },
        tableExams: {
          margin: [0, 10, 0, 10],
          fontSize: 10,
        },
        marksTable: {
          margin: [0, 5, 0, 5],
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
          fontSize: 13,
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

  private commentAfterExaResults(form: FormGroup): any {
    const commentsArray: string[] = [];
    form.value.comments.forEach((comment: string) => commentsArray.push(comment));

    if (form.getRawValue().comments.length > 0) {
      return {
        text: `Komentarz: ${commentsArray.join(' ')}`,
        style: 'defaultStyle',
      };
    } else {
      return {};
    }
  }

  private createForm(): FormGroup {
    return new FormGroup({
      studentName: new FormControl(null, Validators.required),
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

      marks: new FormControl(null),
      avgMark: new FormControl(null),
      frequency: new FormControl(null),
      lead: new FormControl(null),
      respect: new FormControl(null),
      focus: new FormControl(null),
      pronunciation: new FormControl(null),
      vocabulary: new FormControl(null),
      prepareToLecture: new FormControl(null),
      homeworks: new FormControl(null),
      involvement: new FormControl(null),
      behaviour: new FormControl(null),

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

      examRecommendationInNextTermCheckbox: new FormControl(false),
      examRecommendationAcceptCheckbox: new FormControl(false),
      examRecommendationNonCheckbox: new FormControl(false),
      examRecommendationCheckbox: new FormControl(false),
      examRecommendationResult: new FormControl(null),
      examRecommendation: new FormControl(''),
      examRecommendationOptions: new FormControl(null),

      learningRecommendations: new FormControl(null),
      recommendations: new FormArray([]),

      signature: new FormControl(null),
    });
  }
}
