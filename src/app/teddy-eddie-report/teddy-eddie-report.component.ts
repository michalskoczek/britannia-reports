import {
  Component,
  inject,
  ChangeDetectionStrategy,
  computed,
  DestroyRef,
  OnInit,
  signal,
  Signal,
  WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
// @ts-expect-error pdfmake
import pdfMake from 'pdfmake/build/pdfmake';
// @ts-expect-error pdfFont
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { image } from '../shared/images-base64';
import { baner } from '../shared/baner-base64';
import {
  ageTE,
  booksToChoosingTE,
  certificationPurpose,
  courseLevelTE,
  coursesTE,
  languageLevels,
  schoolExamsTE,
  studentsAgeTE,
} from '../shared/development-path';
import { schoolYearsFrom, shortSchoolYear } from '../helper/school-year/school-years';
import { TODAY } from '../shared/today';
import { DevelopmentPathInSchool } from '../model/development-path-in-school';
import { DevelopmentPathTeddyEddie } from '../model/development-path-teddy-eddie';
import { TranslatePipe } from '@ngx-translate/core';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { ButtonComponent } from '../shared/components/button/button.component';
import { InputTextComponent } from '../shared/components/form/input-text/input-text.component';
import { SelectComponent } from '../shared/components/form/select/select.component';
import { DateComponent } from '../shared/components/form/date/date.component';
import { ReportSectionComponent } from '../shared/components/form/report-section/report-section.component';
import { ReportContextComponent } from '../shared/components/form/report-context/report-context.component';
import { StudentPickerComponent } from '../students/student-picker/student-picker.component';
import { SelectOptions } from '../shared/components/form/select/select-options';
import { StudentIdentity } from '../model/student.interface';
import { PdfDownload, PdfDownloadService } from '../shell/pdf-download.service';
import { PdfPreviewService } from '../shell/pdf-preview.service';
import { LayoutService } from '../shared/services/layout.service';
import { STUDENT_IDENTITY_DEFAULTS } from '../students/student-domain';
import { TeddyEddieTemplateFields } from '../model/report-template.interface';
import { TemplatePanelComponent } from '../templates/template-panel/template-panel.component';
import { ReportDate } from '../helper/report-date/report-date';
import { toCalendarDate, toControlDate } from '../helper/templates/calendar-date';

pdfMake.vfs = pdfFonts.vfs;

/** The pieces of a collapsed section's summary, joined; empty pieces are left out. */
const joinSummary = (parts: (string | null | undefined)[]): string =>
  parts.filter((part: string | null | undefined): part is string => !!part && part.trim() !== '').join(' · ');

/**
 * The `date` control as a native `Date`: a `Moment` in the browser (the app's moment adapter), a
 * `Date` under Karma (the specs' native adapter). `Moment` is duck-typed, as in the year form.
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

/** `null` while no age is chosen (there is no path yet), else how many rows of `rows` go into the PDF. */
const rowsInReport = (age: unknown, rows: { shouldDeleteRow: boolean }[] | undefined): number | null => {
  if (!age) {
    return null;
  }

  return (rows ?? []).filter((row: { shouldDeleteRow: boolean }) => !row.shouldDeleteRow).length;
};

@Component({
  selector: 'app-teddy-eddie-report',
  templateUrl: './teddy-eddie-report.component.html',
  styleUrls: ['./teddy-eddie-report.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    MatSlideToggle,
    ButtonComponent,
    InputTextComponent,
    SelectComponent,
    DateComponent,
    ReportSectionComponent,
    ReportContextComponent,
    StudentPickerComponent,
    TemplatePanelComponent,
  ],
})
export class TeddyEddieReportComponent implements OnInit {
  private fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly pdfPreview = inject(PdfPreviewService);
  private readonly pdfDownload = inject(PdfDownloadService);

  /** On a phone the round button in the row with the report's name replaces this report's own. */
  protected readonly isPhone: Signal<boolean> = inject(LayoutService).isPhone;

  /** Today's date for an empty report date, in the form and in the PDF. */
  private readonly reportDate = new ReportDate(inject(TODAY));

  public form: FormGroup = this.fb.nonNullable.group({
    studentName: null,
    name: null,
    date: this.reportDate.prefill(),
    class: [{ value: null, disabled: true }],
    course: null,
    age: null,
    avgMark: null,
    frequency: null,
    developmentLanguageSkillsArray: this.fb.array([]),
    teddyEddieArray: this.fb.array([]),
    learningRecommendations: null,
    recommendations: this.fb.array([]),
    additionalComment: null,
    signature: null,
  });

  public classes: string[] = studentsAgeTE;
  public ageTE: SelectOptions<string>[] = ageTE;

  /**
   * The path's school years, the first one being the year the report is written in. Read once, when
   * the form opens; the immersion table takes up to `ageTE.length` of them and the Cambridge path
   * continues after it for up to `studentsAgeTE.length` more.
   */
  public schoolYears: string[] = schoolYearsFrom(inject(TODAY)(), ageTE.length + studentsAgeTE.length);
  public languageLevels: string[] = languageLevels;
  public certificationPurpose: string[] = certificationPurpose;
  public schoolExamsTE: string[] = schoolExamsTE;
  public courses: string[] = coursesTE;
  public booksToChoosingTE: string[] = booksToChoosingTE;
  public courseLevelTE: string[] = courseLevelTE;

  public indexClass = 0;
  public indexClassTE = 0;

  private readonly imageLogo: string = image;
  private readonly banerLogo: string = baner;

  /**
   * What `app-student-picker` reads as `currentIdentity`, kept current from `form.valueChanges`.
   * A signal because `currentIdentity` is a signal input: a fresh object on every change-detection
   * pass would leave it permanently dirty.
   */
  private readonly identityFields: WritableSignal<StudentIdentity> = signal<StudentIdentity>(
    this.collectStudentIdentity()
  );

  public readonly studentIdentity: Signal<StudentIdentity> = this.identityFields.asReadonly();

  private readonly domainFields: WritableSignal<TeddyEddieTemplateFields> = signal<TeddyEddieTemplateFields>(
    this.collectTemplateFields()
  );

  /**
   * What `app-template-panel` reads as `currentFields` — the left-hand side of the FR-011 diff, kept
   * current from `form.valueChanges`. A signal for the reason `studentIdentity` is one.
   */
  public readonly templateFields: Signal<TeddyEddieTemplateFields> = this.domainFields.asReadonly();

  /** The template the report follows, as the panel names it; shown in the collapsed context line. */
  protected readonly appliedTemplateName: WritableSignal<string> = signal('');

  /** `form.getRawValue()`, kept current from `form.valueChanges`; the section summaries read it. */
  private readonly formValue: WritableSignal<Record<string, any>> = signal<Record<string, any>>(
    this.form.getRawValue()
  );

  /** What the collapsed context card says: the student and the age. */
  protected readonly contextSummary = computed(() => {
    const value: Record<string, any> = this.formValue();

    return {
      studentName: (value['studentName'] as string | null) ?? '',
      age: this.ageLabel(value['age']),
    };
  });

  /** What a collapsed "Basic information" says: name · age · date. */
  protected readonly basicSummary: Signal<string> = computed(() => {
    const value: Record<string, any> = this.formValue();
    const date: Date | null = toNativeDate(value['date']);

    return joinSummary([
      value['studentName'] as string | null,
      this.ageLabel(value['age']),
      date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('pl-PL') : '',
    ]);
  });

  /** `null` while no age is chosen, else how many immersion years go into the PDF. */
  protected readonly immersionYearsInReport: Signal<number | null> = computed(() => {
    const value: Record<string, any> = this.formValue();

    return rowsInReport(value['age'], value['teddyEddieArray']);
  });

  /** `null` while no age is chosen, else how many Cambridge-path years go into the PDF. */
  protected readonly cambridgeYearsInReport: Signal<number | null> = computed(() => {
    const value: Record<string, any> = this.formValue();

    return rowsInReport(value['age'], value['developmentLanguageSkillsArray']);
  });

  /** What the live preview shows (S-19): the definition `generatePDF` downloads, for the current form. */
  private readonly previewDefinition: Signal<unknown> = computed(() => {
    this.formValue();

    return this.pdfDefinition(this.form);
  });

  /** "Generuj PDF" on a phone, in the row with the report's name. No required fields, so always enabled. */
  private readonly phoneDownload: Signal<PdfDownload | null> = signal<PdfDownload | null>({
    disabled: false,
    missingMessage: '',
    download: () => this.downloadPDF(),
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.identityFields.set(this.collectStudentIdentity());
      this.domainFields.set(this.collectTemplateFields());
      this.formValue.set(this.form.getRawValue());
    });

    // Through `valueChanges`, not a select handler: a programmatic write to `age` (a template, a
    // fixture) builds both tables just as a teacher's choice does. That also lets a write that is not
    // an age through (`form.reset()` writes null), and `initTableTE` would build one row from it, so
    // anything that is not an option of the age select empties both paths instead.
    this.form.controls['age'].valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((age: unknown) => {
        if (this.isAgeOption(age)) {
          this.setTableTE(age);
        } else {
          this.clearPaths();
        }
      });
  }

  ngOnInit(): void {
    this.pdfPreview.register(this.previewDefinition);
    this.destroyRef.onDestroy(() => this.pdfPreview.clear(this.previewDefinition));
    this.pdfDownload.register(this.phoneDownload);
    this.destroyRef.onDestroy(() => this.pdfDownload.clear(this.phoneDownload));
  }

  private isAgeOption(age: unknown): age is string {
    return this.ageTE.some((option: SelectOptions<string>) => option.value === age);
  }

  /** Both paths as on an untouched form: no rows, so the sections show the "choose an age" note. */
  private clearPaths(): void {
    this.form.setControl('teddyEddieArray', this.fb.array([]));
    this.form.setControl('developmentLanguageSkillsArray', this.fb.array([]));
  }

  /**
   * Who the report is about, as the picker compares it (FR-024). This form identifies the student by
   * the full name only: its `class` control is disabled and unread, and the roster's class is a school
   * class while Teddy Eddie works from a pre-school age. So `name`, `sex` and `class` are handed over
   * at their defaults: `diffIdentity` never reports a field still at its default, and a pick never
   * writes them.
   */
  public collectStudentIdentity(): StudentIdentity {
    return {
      studentName: (this.form.getRawValue().studentName as string | null) ?? STUDENT_IDENTITY_DEFAULTS.studentName,
      name: null,
      sex: null,
      class: null,
    };
  }

  /** Reads the Teddy Eddie template domain (`date`, `age`) out of `form` (FR-021). */
  public collectTemplateFields(): TeddyEddieTemplateFields {
    return {
      date: toCalendarDate(this.reportDate.chosen(this.form.controls['date'].value)),
      age: (this.form.controls['age'].value as string | null) ?? null,
    };
  }

  /**
   * Writes a template payload into `form` (FR-021): `date`, then `age` — and `age` only when it
   * differs from the form's. Every write of `age`, even of the same value, rebuilds both paths and
   * drops the rows the teacher filled; the panel's confirmation has already listed a filled age
   * that changes, so a write here is one the teacher agreed to.
   */
  public applyTemplateFields(fields: TeddyEddieTemplateFields): void {
    this.form.controls['date'].setValue(this.reportDate.orPrefill(toControlDate(fields.date)));

    if (fields.age !== ((this.form.controls['age'].value as string | null) ?? null)) {
      this.form.controls['age'].setValue(fields.age);
    }
  }

  /** Writes a picked student into `studentName` only (FR-024); every other control stays untouched. */
  public applyStudentIdentity(identity: StudentIdentity): void {
    this.form.controls['studentName'].setValue(identity.studentName);
  }

  private ageLabel(age: unknown): string {
    return this.ageTE.find((option: SelectOptions<string>) => option.value === age)?.label ?? '';
  }

  public initClassesFromFirstSelectedClass(classValue: string): void {
    this.indexClass = this.classes.findIndex((r: string) => r === classValue);

    const shortClassesInSchool: string[] = this.classes.slice(this.indexClass);
    const yearsCount: number = this.teddyEddieArray.length;

    const newArray = new FormArray<FormGroup>([]);
    for (let i = 0; i < shortClassesInSchool.length; i++) {
      newArray.push(
        new FormGroup({
          schoolYear: new FormControl({
            value: this.schoolYears[i + yearsCount],
            disabled: true,
          }),
          classInSchool: new FormControl({
            value: shortClassesInSchool[i],
            disabled: true,
          }),
          course: new FormControl(null),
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

    this.form.setControl('developmentLanguageSkillsArray', newArray);
  }

  public initTableTE(age: string): void {
    this.indexClassTE = this.ageTE.findIndex((r: SelectOptions<string>) => r.value === age);

    const shortTable: SelectOptions<string>[] = this.ageTE.slice(this.indexClassTE);

    const newArray = new FormArray<FormGroup>([]);
    for (let i = 0; i < shortTable.length; i++) {
      newArray.push(
        new FormGroup({
          schoolYear: new FormControl({
            value: this.schoolYears[i],
            disabled: true,
          }),
          studentsAge: new FormControl({
            value: shortTable[i].value,
            disabled: true,
          }),
          course: new FormControl(null),
          courseLevel: new FormControl(null),
          book: new FormControl(null),
          shouldDeleteRow: new FormControl(false),
        })
      );
    }

    this.form.setControl('teddyEddieArray', newArray);
  }
  private addSchoolExam(shortClassesInSchool: string): string | null {
    switch (shortClassesInSchool) {
      case 'Klasa 3 SP':
        return 'Trzecioteścik';
      case 'Klasa 8 SP':
        return 'Egzamin 8-klasisty';
      default:
        return null;
    }
  }

  private setDisabledInSchoolExam(shortClassesInSchool: string): boolean {
    return !(shortClassesInSchool === 'Klasa IV LIC/TECH' || shortClassesInSchool === 'Klasa V TECH');
  }

  public setClasses(classValue: string): void {
    this.indexClass = this.classes.findIndex((r: string) => {
      return r === this.form.getRawValue()['class'];
    });

    this.initClassesFromFirstSelectedClass(classValue);
  }

  public setTableTE(age: string): void {
    this.initTableTE(age);
    this.setClasses('Klasa 2 SP');
  }

  get developmentLanguageSkillsArray(): FormArray {
    return this.form.get('developmentLanguageSkillsArray') as FormArray;
  }

  get teddyEddieArray(): FormArray {
    return this.form.get('teddyEddieArray') as FormArray;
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

  public downloadPDF(): any {
    this.generatePDF(this.form);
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
      studentName.split(' ').join('-') + '_teddy_eddie_report_' + shortSchoolYear(this.schoolYears[0]);
    pdfMake.createPdf(this.pdfDefinition(form)).download(fileName);
  }

  /**
   * The `pdfmake` document definition of the report, the one `generatePDF` downloads and the live preview
   * renders (S-19). It never throws for any value the form can hold: the untouched form builds, an empty
   * date prints as today's (#163) and other empty fields print as they always have (`null`).
   */
  public pdfDefinition(form: FormGroup): unknown {
    const date: string = this.reportDate.print(form.value.date);

    return {
      content: [
        {
          image: this.banerLogo,
          width: 250,
          height: 65,
          alignment: 'center',
          margin: [0, 0, 0, 10],
        },
        {
          text: 'Prognozowana ścieżka rozwoju językowego',
          bold: true,
          margin: [0, 15, 0, 5],
          fontSize: 15,
          alignment: 'center',
        },
        {
          text: [`Imię i Nazwisko: `, { text: `${form.value.studentName}`, style: 'subtitle' }],
          margin: [0, 5, 0, 5],
          alignment: 'center',
        },
        {
          text: [`Data: `, { text: `${date}`, style: 'subtitle' }],
          margin: [0, 5, 0, 40],
          alignment: 'center',
        },
        {
          text: 'Gratulujemy zaangażowania w tym roku szkolnym!',
          margin: [0, 0, 0, 5],
          fontSize: 11,
          alignment: 'center',
        },
        {
          text: 'Poniżej przedstawiamy prognozowaną ścieżkę rozwoju językowego ucznia na kolejne lata.',
          margin: [0, 0, 0, 40],
          fontSize: 11,
          alignment: 'center',
        },
        {
          text: 'METODA TEDDY EDDIE - zanurzenie w angielski',
          margin: [0, 0, 0, 0],
          fontSize: 11,
          alignment: 'center',
          bold: true,
        },
        this.generateTETable(form),
        {
          text: 'ŚCIEŻKA CAMBRIDGE - cele certyfikacyjne',
          margin: [0, 5, 0, 0],
          fontSize: 11,
          alignment: 'center',
          bold: true,
        },
        this.generateDevelopmentLanguageSkillsTable(form),
        {
          text:
            'W zależności od przyszłorocznego wkładu pracy, czyli poziomu motywacji i zaangażowania na\n' +
            'lekcjach oraz systematyczności utrwalania wiedzy w domu, prognozowana ścieżka rozwoju\n' +
            'językowego może ulec zmianie na koniec kolejnego roku szkolnego.',
          margin: [0, 15, 0, 5],
          fontSize: 11,
          alignment: 'center',
        },
        {
          text: 'Trzymamy kciuki za dalszy piękny rozwój językowy!',
          margin: [0, 15, 0, 10],
          fontSize: 11,
          alignment: 'center',
        },
        {
          image: this.imageLogo,
          width: 125,
          height: 110,
          alignment: 'center',
          margin: [0, 20, 0, 0],
        },
      ],
      styles: {
        tableHeader: {
          fontSize: 10,
          bold: true,
        },
        tableExample: {
          margin: [0, 10, 0, 2],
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

  private generateRowsInTETable(form: FormGroup): any {
    const formValue = form.getRawValue();

    const arraySkills: DevelopmentPathTeddyEddie[] = [];

    formValue.teddyEddieArray.forEach((row: DevelopmentPathTeddyEddie) => {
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
        text: `Wiek ucznia`,
        style: 'tableHeader',
        alignment: 'center',
      },
      {
        text: 'Kurs',
        style: 'tableHeader',
        alignment: 'center',
      },
      {
        text: 'Poziom kursu',
        style: 'tableHeader',
        alignment: 'center',
      },
      {
        text: 'Księga',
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
          text: item.studentsAge,
          alignment: 'center',
        },
        {
          text: item.course,
          alignment: 'center',
        },
        {
          text: item.courseLevel ? item.courseLevel : '',
          alignment: 'center',
        },
        {
          text: item.book,
          alignment: 'center',
        },
      ]);
    }

    return arrayWithObjects;
  }

  private generateDevelopmentLanguageSkillsTable(form: FormGroup) {
    return {
      style: 'tableExample',
      margin: [0, 5, 0, 10],
      table: {
        widths: ['auto', '*', '*', '*', '*'],
        headerRows: 1,
        body: this.generateRowsInDevelopmentLanguageSkillsTable(form),
      },
    };
  }

  private generateTETable(form: FormGroup) {
    return {
      style: 'tableExample',
      margin: [0, 5, 0, 25],
      table: {
        widths: ['auto', '*', '*', '*', '*'],
        headerRows: 1,
        body: this.generateRowsInTETable(form),
      },
    };
  }
}
