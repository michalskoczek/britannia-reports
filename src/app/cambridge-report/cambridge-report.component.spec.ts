import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { FormArray, FormGroup, Validators } from '@angular/forms';
import { signal, WritableSignal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { PdfDownload, PdfDownloadService } from '../shell/pdf-download.service';
import { PdfPreviewService } from '../shell/pdf-preview.service';
import { LayoutService } from '../shared/services/layout.service';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';

import { CambridgeReportComponent, ExamSkill } from './cambridge-report.component';
import { TODAY } from '../shared/today';
import { ExamTypes } from '../shared/enum/exam-type.enum';
import { Sex } from '../shared/enum/sex.enum';
import { examsRecommendations, resultOfExam } from '../shared/exams';
import { classes, courses, teachers } from '../shared/select-values';
import { translateTestingProviders } from '../shared/testing/translate-testing';
import { semestrReportTestingProviders } from '../shared/testing/semestr-report-testing';
import { cambridgeFixtures } from '../shared/testing/pdf-fidelity/fixtures/cambridge-report.fixture';
import { cambridgeEdgeFixtures } from '../shared/testing/pdf-fidelity/fixtures/edge/cambridge-report.edge.fixture';
import { capturePdfDefinition, renderToBlob } from '../shared/testing/pdf-fidelity/render-pdf';
import { describeTemplatePartition } from '../shared/testing/template-partition';
import {
  CAMBRIDGE_PER_STUDENT_FIELDS,
  CAMBRIDGE_STUDENT_IDENTITY_FIELDS,
  CAMBRIDGE_UNREACHABLE_FIELDS,
} from '../templates/template-domain';
import { By } from '@angular/platform-browser';
import { CambridgeTemplateFields } from '../model/report-template.interface';
import { TemplatePanelComponent } from '../templates/template-panel/template-panel.component';
import { StudentPickerComponent } from '../students/student-picker/student-picker.component';
import {
  CambridgePdfDocument,
  CambridgeReportValue,
  GroupPdfDocument,
  ImportedCambridgeStudent,
  ImportWarning,
} from '../model/cambridge-import.interface';
import { WARNING_KEYS } from '../helper/cambridge/csv/match-options';
import { readCambridgeCsv } from '../helper/cambridge/csv/read-cambridge-csv';
import { A2_B1_CSV, B2_C1_CSV, YLE_CSV } from '../shared/testing/cambridge-csv-fixtures';
import { CambridgeGroup } from './group/cambridge-group';

describe('CambridgeReportComponent — PDF fidelity smoke', () => {
  let component: CambridgeReportComponent;
  let fixture: ComponentFixture<CambridgeReportComponent>;
  let originalTimeout: number;

  beforeEach(async () => {
    // Each case embeds the Roboto VFS and the base64 logo, which overruns Jasmine's 5s default.
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [CambridgeReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CambridgeReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  cambridgeFixtures.forEach((reportFixture) => {
    it(`produces a renderable PDF for "${reportFixture.id}"`, async () => {
      reportFixture.apply(component);

      const definition = capturePdfDefinition(() => component.generatePDF(component.form));

      expect(definition).toBeTruthy();

      const blob = await renderToBlob(definition);

      expect(blob.size).toBeGreaterThan(0);
      expect(blob.type).toBe('application/pdf');
      expect(await blob.slice(0, 4).text()).toBe('%PDF');
    });

    it(`builds the same definition through pdfDefinition as the download for "${reportFixture.id}"`, () => {
      reportFixture.apply(component);

      const downloaded = capturePdfDefinition(() => component.generatePDF(component.form));

      expect(component.pdfDefinition(component.form)).toEqual(downloaded);
    });
  });

  describe('pdfDefinition on a form the preview can see (S-20)', () => {
    it('does not throw on a blank form', () => {
      expect(() => component.pdfDefinition(component.form)).not.toThrow();
      expect(component.pdfDefinition(component.form)).toBeTruthy();
    });

    it('does not throw with only an exam type chosen', () => {
      component.examTypeChoice.setValue(ExamTypes.A2_KEY);

      expect((component.form.controls['listeningA2B1Array'] as FormArray).length).toBe(1);
      expect(() => component.pdfDefinition(component.form)).not.toThrow();
      expect(component.pdfDefinition(component.form)).toBeTruthy();
    });

    it('still gives the preview a copyable definition after a PDF was rendered', async () => {
      component.form.controls['studentName'].setValue('Jan Kowalski');

      // pdfmake writes layout data into the definition it renders; a download must not reach the next one
      await renderToBlob(component.pdfDefinition(component.form));

      expect(() => structuredClone(component.pdfDefinition(component.form))).not.toThrow();
    });
  });
});

/**
 * Risk #1 of `context/foundation/test-plan.md`: a teacher fills a report, clicks download, and no PDF
 * appears because the builder throws on input they could legitimately enter.
 *
 * The assertion has to RENDER, not just capture. `capturePdfDefinition` alone would pass over any
 * failure that happens inside pdfmake's own measurement pass — the year-end report's empty detail
 * table built a perfectly valid-looking definition and only `renderToBlob` reached the throw.
 *
 * There is deliberately no untouched-form case here. `studentName` is required and the download
 * button is `[disabled]="form.invalid"`, so an untouched form is not downloadable; asserting it
 * would only prove that this spec bypasses the gate, which it does. Phase 4's gate assertions below
 * are what hold that premise in place.
 */
describe('CambridgeReportComponent — reachable edge states', () => {
  let component: CambridgeReportComponent;
  let fixture: ComponentFixture<CambridgeReportComponent>;
  let originalTimeout: number;

  beforeEach(async () => {
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [CambridgeReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CambridgeReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  cambridgeEdgeFixtures.forEach((reportFixture) => {
    it(`produces a renderable PDF for "${reportFixture.id}"`, async () => {
      reportFixture.apply(component);

      const definition = capturePdfDefinition(() => component.generatePDF(component.form));

      expect(definition).toBeTruthy();

      const blob = await renderToBlob(definition);

      expect(blob.size).toBeGreaterThan(0);
      expect(blob.type).toBe('application/pdf');
      expect(await blob.slice(0, 4).text()).toBe('%PDF');
    });
  });
});

/**
 * The premise the edge fixtures rest on.
 *
 * `cambridge-report.edge.fixture.ts` sets `studentName` as its floor and gives the reason in prose:
 * that control carries the form's one validator, and the download button is `[disabled]="form.invalid"`
 * (`cambridge-report.component.html:285`), so an untouched form is not downloadable. Every spec above
 * calls `generatePDF` directly and walks straight past that gate — which means nothing above would
 * notice if the gate went away. The floor would quietly become a state a teacher *can* reach, and the
 * suite would stay green while the input space widened underneath it.
 *
 * These two assertions are what make that noticeable. They read the *rendered* control rather than the
 * binding text, so it is removing the disabled behaviour that turns them red, not respelling it.
 */
describe('CambridgeReportComponent — the submit gate', () => {
  let component: CambridgeReportComponent;
  let fixture: ComponentFixture<CambridgeReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CambridgeReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CambridgeReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('starts invalid on an untouched form', () => {
    expect(component.form.invalid).toBeTrue();
  });

  it('renders the download control disabled while the form is invalid', () => {
    const download = fixture.nativeElement.querySelector('.generate-btn button') as HTMLButtonElement | null;

    expect(download).not.toBeNull();
    expect(download!.disabled).toBeTrue();
  });
});

/**
 * The form model is frozen for the duration of the `report-design-refresh` change (roadmap `S-05b`).
 * See the matching block in `semestr-report.component.spec.ts` for why this exists.
 *
 * This form carries the extra risk: `S-05b` extracts the eleven repeated exam blocks into a child
 * component that reaches the parent form through `ControlContainer`. If the extraction gets a control
 * name wrong, the exam rows quietly stop feeding the PDF while every other check still passes. The
 * exam-row assertion below is what catches that.
 */
describe('CambridgeReportComponent — form model contract', () => {
  const EXAM_ARRAYS = [
    'listeningA1Array',
    'listeningA2B1Array',
    'listeningB2C1Array',
    'readingA2B1Array',
    'readingB2C1Array',
    'speakingA1Array',
    'speakingA2B1Array',
    'speakingB2C1Array',
    'useOfEnglishB2C1Array',
    'writingA2B1Array',
    'writingAndReadingA1Array',
    'writingB2C1Array',
  ];

  const EXPECTED_ARRAYS = ['comments', ...EXAM_ARRAYS, 'recommendations'].sort();

  const EXPECTED_CONTROLS = [
    'avgMark',
    'behaviour',
    'class',
    'course',
    'date',
    'examRecommendation',
    'examRecommendationAcceptCheckbox',
    'examRecommendationCheckbox',
    'examRecommendationInNextTermCheckbox',
    'examRecommendationNonCheckbox',
    'examRecommendationOptions',
    'examRecommendationResult',
    'focus',
    'frequency',
    'homeworks',
    'involvement',
    'lead',
    'learningRecommendations',
    'marks',
    'name',
    'ownEducationMaterial',
    'ownTitleStudentBook',
    'prepareToLecture',
    'pronunciation',
    'realizedMaterial',
    'respect',
    'sex',
    'signature',
    'studentBookTitle',
    'studentName',
    'teachers',
    'typeOfExam',
    'vocabulary',
    ...EXPECTED_ARRAYS,
  ].sort();

  let component: CambridgeReportComponent;
  let fixture: ComponentFixture<CambridgeReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CambridgeReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CambridgeReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('exposes exactly the expected control names', () => {
    expect(Object.keys(component.form.controls).sort()).toEqual(EXPECTED_CONTROLS);
  });

  describeTemplatePartition('cambridge', () => component.form, {
    identity: CAMBRIDGE_STUDENT_IDENTITY_FIELDS,
    perStudent: CAMBRIDGE_PER_STUDENT_FIELDS,
    unreachable: CAMBRIDGE_UNREACHABLE_FIELDS,
  });

  it('declares exactly the expected FormArrays', () => {
    const actualArrays = Object.keys(component.form.controls)
      .filter((name) => component.form.get(name) instanceof FormArray)
      .sort();

    expect(actualArrays).toEqual(EXPECTED_ARRAYS);
  });

  it('builds exam-term rows with exactly the expected inner control names, in every exam array', () => {
    EXAM_ARRAYS.forEach((arrayName) => {
      component.addNextExamTerm(arrayName);

      const rows = component.form.get(arrayName) as FormArray;

      expect(rows.length).withContext(arrayName).toBe(1);
      expect(Object.keys((rows.at(0) as FormGroup).controls).sort())
        .withContext(arrayName)
        .toEqual(['date', 'result', 'score']);
    });
  });

  it('removes an exam-term row from the array it was told to', () => {
    component.addNextExamTerm('listeningA1Array');
    component.addNextExamTerm('listeningA1Array');
    component.addNextExamTerm('readingA2B1Array');

    component.onRemoveExamTerm(0, 'listeningA1Array');

    expect((component.form.get('listeningA1Array') as FormArray).length).toBe(1);
    expect((component.form.get('readingA2B1Array') as FormArray).length).toBe(1);
  });
});

/**
 * The S-12 behaviour (FR-024, FR-027, FR-028), pinned before the layout changes: the row factory, the
 * proposed decision and its override rule, the exam-type seam, the picker's domain, the
 * recommendation cards and the collapsed summaries.
 */
describe('CambridgeReportComponent — S-12 behaviour', () => {
  const PINNED_TODAY = new Date(2026, 5, 12);
  const A2B1 = ['listeningA2B1Array', 'readingA2B1Array', 'writingA2B1Array', 'speakingA2B1Array'];
  const ALL_ARRAYS = [
    'listeningA1Array',
    'writingAndReadingA1Array',
    'speakingA1Array',
    'listeningA2B1Array',
    'readingA2B1Array',
    'writingA2B1Array',
    'speakingA2B1Array',
    'listeningB2C1Array',
    'readingB2C1Array',
    'useOfEnglishB2C1Array',
    'writingB2C1Array',
    'speakingB2C1Array',
  ];

  let component: CambridgeReportComponent;
  let fixture: ComponentFixture<CambridgeReportComponent>;
  let dialogAnswer: boolean | undefined;
  let dialogOpen: jasmine.Spy;

  const rows = (arrayName: string): FormArray => component.form.get(arrayName) as FormArray;
  const row = (arrayName: string, index = 0): FormGroup => rows(arrayName).at(index) as FormGroup;

  beforeEach(async () => {
    dialogAnswer = true;
    dialogOpen = jasmine.createSpy('open').and.callFake(() => ({ afterClosed: () => of(dialogAnswer) }));

    await TestBed.configureTestingModule({
      imports: [CambridgeReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
        { provide: TODAY, useValue: () => new Date(PINNED_TODAY) },
        { provide: MatDialog, useValue: { open: dialogOpen } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CambridgeReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('a new test row', () => {
    beforeEach(() => component.addNextExamTerm('listeningA2B1Array'));

    it('is dated today', () => {
      expect(row('listeningA2B1Array').controls['date'].value).toEqual(PINNED_TODAY);
    });

    it('proposes the decision from the score', () => {
      row('listeningA2B1Array').controls['score'].setValue(75);

      expect(row('listeningA2B1Array').controls['result'].value).toBe(resultOfExam[2]);
    });

    it('follows a proposed decision when the score changes', () => {
      row('listeningA2B1Array').controls['score'].setValue(75);
      row('listeningA2B1Array').controls['score'].setValue(90);

      expect(row('listeningA2B1Array').controls['result'].value).toBe(resultOfExam[0]);
    });

    it('keeps a hand-picked decision when the score changes', () => {
      row('listeningA2B1Array').controls['score'].setValue(75);
      row('listeningA2B1Array').controls['result'].setValue(resultOfExam[4]);
      row('listeningA2B1Array').controls['score'].setValue(76);

      expect(row('listeningA2B1Array').controls['result'].value).toBe(resultOfExam[4]);
    });

    it('clears a proposed decision when the score is cleared', () => {
      row('listeningA2B1Array').controls['score'].setValue(75);
      row('listeningA2B1Array').controls['score'].setValue(null);

      expect(row('listeningA2B1Array').controls['result'].value).toBeNull();
    });

    it('keeps a hand-picked decision when the score is cleared', () => {
      row('listeningA2B1Array').controls['score'].setValue(75);
      row('listeningA2B1Array').controls['result'].setValue(resultOfExam[1]);
      row('listeningA2B1Array').controls['score'].setValue(null);

      expect(row('listeningA2B1Array').controls['result'].value).toBe(resultOfExam[1]);
    });

    it('proposes nothing for a score above 100', () => {
      row('listeningA2B1Array').controls['score'].setValue(105);

      expect(row('listeningA2B1Array').controls['result'].value).toBeNull();
    });
  });

  describe('the exam type', () => {
    it("leaves one test dated today in each of the chosen type's skills and empties every other array", () => {
      component.addNextExamTerm('listeningA1Array');
      component.addNextExamTerm('speakingB2C1Array');

      component.examTypeChoice.setValue(ExamTypes.A2_KEY);

      expect(component.form.controls['typeOfExam'].value).toBe(ExamTypes.A2_KEY);
      ALL_ARRAYS.forEach((arrayName: string) => {
        const expected = A2B1.includes(arrayName) ? 1 : 0;

        expect(rows(arrayName).length).withContext(arrayName).toBe(expected);
      });
      A2B1.forEach((arrayName: string) => {
        expect(row(arrayName).controls['date'].value).withContext(arrayName).toEqual(PINNED_TODAY);
      });
      expect(component.selectedExamGroup().map((skill: ExamSkill) => skill.arrayName)).toEqual(A2B1);
      expect(component.form.dirty).toBeTrue();
    });

    it('asks before starting over when a test holds a score, and starts over on confirm', () => {
      component.examTypeChoice.setValue(ExamTypes.A2_KEY);
      row('listeningA2B1Array').controls['score'].setValue(80);

      component.examTypeChoice.setValue(ExamTypes.FLYERS);

      expect(dialogOpen).toHaveBeenCalledTimes(1);
      expect(component.form.controls['typeOfExam'].value).toBe(ExamTypes.FLYERS);
      expect(rows('listeningA2B1Array').length).toBe(0);
      ['listeningA1Array', 'writingAndReadingA1Array', 'speakingA1Array'].forEach((arrayName: string) => {
        expect(rows(arrayName).length).withContext(arrayName).toBe(1);
        expect(row(arrayName).controls['score'].value).withContext(arrayName).toBeNull();
      });
    });

    [false, undefined].forEach((answer: boolean | undefined) => {
      it(`keeps the tests and the previous type when the dialog closes with ${answer}`, () => {
        component.examTypeChoice.setValue(ExamTypes.A2_KEY);
        row('readingA2B1Array').controls['result'].setValue(resultOfExam[1]);
        dialogAnswer = answer;

        component.examTypeChoice.setValue(ExamTypes.FLYERS);

        expect(component.form.controls['typeOfExam'].value).toBe(ExamTypes.A2_KEY);
        expect(component.examTypeChoice.value).toBe(ExamTypes.A2_KEY);
        expect(row('readingA2B1Array').controls['result'].value).toBe(resultOfExam[1]);
        expect(rows('listeningA1Array').length).toBe(0);
      });
    });

    it('shows the previous type checked on the chips after a refusal', () => {
      const checkedChip = (): string | undefined =>
        (
          Array.from(fixture.nativeElement.querySelectorAll('app-chips input[type="radio"]')) as HTMLInputElement[]
        ).find((radio: HTMLInputElement) => radio.checked)?.value;
      component.examTypeChoice.setValue(ExamTypes.A2_KEY);
      row('listeningA2B1Array').controls['score'].setValue(70);
      fixture.detectChanges();
      dialogAnswer = false;

      component.examTypeChoice.setValue(ExamTypes.FLYERS);
      fixture.detectChanges();

      expect(checkedChip()).toBe(ExamTypes.A2_KEY);
    });

    it('does not ask when the tests hold only their dates', () => {
      component.examTypeChoice.setValue(ExamTypes.A2_KEY);

      component.examTypeChoice.setValue(ExamTypes.B2_FIRST);

      expect(dialogOpen).not.toHaveBeenCalled();
      expect(component.form.controls['typeOfExam'].value).toBe(ExamTypes.B2_FIRST);
    });

    it('redraws the skill cards when the teacher switches between two types that share the arrays', () => {
      const termsOnScreen = (): number[] =>
        Array.from(fixture.nativeElement.querySelectorAll('app-exam-term-rows') as NodeListOf<HTMLElement>).map(
          (card: HTMLElement) => card.querySelectorAll('.term').length
        );
      component.examTypeChoice.setValue(ExamTypes.A2_KEY);
      fixture.detectChanges();
      component.addNextExamTerm('readingA2B1Array');
      fixture.detectChanges();

      expect(termsOnScreen()).toEqual([1, 2, 1, 1]);

      component.examTypeChoice.setValue(ExamTypes.B1_PRELIMINARY);
      fixture.detectChanges();

      expect(termsOnScreen()).toEqual([1, 1, 1, 1]);
    });

    it('adds and removes no rows when typeOfExam is written directly, but shows its skills', () => {
      component.addNextExamTerm('listeningA2B1Array');
      component.addNextExamTerm('listeningA2B1Array');

      component.form.patchValue({ typeOfExam: ExamTypes.B1_PRELIMINARY });

      expect(rows('listeningA2B1Array').length).toBe(2);
      expect(rows('readingA2B1Array').length).toBe(0);
      expect(component.examTypeChoice.value).toBe(ExamTypes.B1_PRELIMINARY);
      expect(component.selectedExamGroup().map((skill: ExamSkill) => skill.arrayName)).toEqual(A2B1);
    });

    it('keeps the maximal fixture at two tests per skill with its own decisions', () => {
      cambridgeFixtures.find((item) => item.id === 'cambridge-maximal')!.apply(component);

      A2B1.forEach((arrayName: string) => {
        expect(rows(arrayName).length).withContext(arrayName).toBe(2);
        expect(row(arrayName, 0).controls['result'].value).withContext(arrayName).toBe(resultOfExam[2]);
        expect(row(arrayName, 1).controls['result'].value).withContext(arrayName).toBe(resultOfExam[0]);
      });
    });
  });

  describe('the template panel', () => {
    const template = (overrides: Partial<CambridgeTemplateFields> = {}): CambridgeTemplateFields => ({
      date: '2026-06-12',
      course: courses[0],
      teachers: [teachers[0]],
      signature: 'Anna Nowak',
      typeOfExam: null,
      ...overrides,
    });

    /** Every control a Cambridge template does not own, the tests included. */
    const outsideTemplate = (): Record<string, unknown> => {
      const value: Record<string, unknown> = { ...component.form.getRawValue() };

      ['date', 'course', 'teachers', 'signature', 'typeOfExam'].forEach((field: string) => delete value[field]);

      return value;
    };

    it('is mounted beside the picker, for Cambridge templates', () => {
      const panel = fixture.debugElement.query(By.directive(TemplatePanelComponent));

      expect(panel).not.toBeNull();
      expect((panel.componentInstance as TemplatePanelComponent<'cambridge'>).kind()).toBe('cambridge');
    });

    it('is handed the template fields the form holds, kept current', () => {
      component.form.patchValue({ studentName: 'Jan', course: courses[1], typeOfExam: ExamTypes.FLYERS });

      expect(component.templateFields()).toEqual({
        date: null,
        course: courses[1],
        teachers: null,
        signature: null,
        typeOfExam: ExamTypes.FLYERS,
      });
    });

    it('writes the plain fields and leaves identity, tests and the recommendation untouched', () => {
      component.examTypeChoice.setValue(ExamTypes.A2_KEY);
      row('listeningA2B1Array').controls['score'].setValue(80);
      component.form.patchValue({
        studentName: 'Jan Kowalski',
        class: classes[0].value,
        examRecommendationOptions: '1',
      });
      const before: Record<string, unknown> = outsideTemplate();

      component.applyTemplateFields(template({ typeOfExam: ExamTypes.A2_KEY }));

      expect(outsideTemplate()).toEqual(before);
      expect(component.collectTemplateFields()).toEqual(template({ typeOfExam: ExamTypes.A2_KEY }));
      expect(dialogOpen).not.toHaveBeenCalled();
    });

    it('seeds one test per skill dated today when it brings an exam type to an empty form', () => {
      component.applyTemplateFields(template({ typeOfExam: ExamTypes.A2_KEY }));

      ALL_ARRAYS.forEach((arrayName: string) => {
        expect(rows(arrayName).length)
          .withContext(arrayName)
          .toBe(A2B1.includes(arrayName) ? 1 : 0);
      });
      expect(row('readingA2B1Array').controls['date'].value).toEqual(PINNED_TODAY);
      expect(component.examTypeChoice.value).toBe(ExamTypes.A2_KEY);
      expect(component.selectedExamGroup().map((skill: ExamSkill) => skill.arrayName)).toEqual(A2B1);
    });

    it('starts the tests over for another type without asking a second time', () => {
      component.examTypeChoice.setValue(ExamTypes.A2_KEY);
      row('listeningA2B1Array').controls['score'].setValue(80);

      component.applyTemplateFields(template({ typeOfExam: ExamTypes.FLYERS }));

      expect(dialogOpen).not.toHaveBeenCalled();
      expect(rows('listeningA2B1Array').length).toBe(0);
      ['listeningA1Array', 'writingAndReadingA1Array', 'speakingA1Array'].forEach((arrayName: string) => {
        expect(rows(arrayName).length).withContext(arrayName).toBe(1);
      });
      expect(component.examTypeChoice.value).toBe(ExamTypes.FLYERS);
    });

    it('clears every test for a template without an exam type', () => {
      component.examTypeChoice.setValue(ExamTypes.A2_KEY);

      component.applyTemplateFields(template({ typeOfExam: null }));

      ALL_ARRAYS.forEach((arrayName: string) => {
        expect(rows(arrayName).length).withContext(arrayName).toBe(0);
      });
      expect(component.examTypeChoice.value).toBeNull();
    });

    it('does not count an applied template as typing', () => {
      component.applyTemplateFields(template({ typeOfExam: ExamTypes.FLYERS }));

      expect(component.form.dirty).toBeFalse();
    });
  });

  describe('the student picker', () => {
    it('hands over the full name and the class, with name and sex at their defaults', () => {
      component.form.patchValue({ studentName: 'Anna Nowak', name: 'Ania', sex: Sex.FEMALE, class: classes[2].value });

      expect(component.studentIdentity()).toEqual({
        studentName: 'Anna Nowak',
        name: null,
        sex: null,
        class: classes[2].value,
      });
    });

    it('writes the full name and the class only, and closes the identity fields', () => {
      component.addNextExamTerm('listeningA1Array');
      component.form.patchValue({ name: 'Ania', sex: Sex.FEMALE, course: courses[1] });
      const before = component.form.getRawValue();

      component.applyStudentIdentity({
        studentName: 'Jan Kowalski',
        name: 'Jasiek',
        sex: Sex.MALE,
        class: classes[4].value,
      });

      const after = component.form.getRawValue();

      expect(after.studentName).toBe('Jan Kowalski');
      expect(after.class).toBe(classes[4].value);
      Object.keys(before)
        .filter((key: string) => key !== 'studentName' && key !== 'class')
        .forEach((key: string) => expect(after[key]).withContext(key).toEqual(before[key]));
      expect(component.identityOpen()).toBeTrue();
    });

    it('writes null for a class this form does not know', () => {
      component.applyStudentIdentity({ studentName: 'Jan Kowalski', name: null, sex: null, class: 'no such class' });

      expect(component.form.controls['class'].value).toBeNull();
    });
  });

  describe('the recommendation', () => {
    it('clears the chosen exam when another card is chosen', () => {
      component.form.controls['examRecommendationOptions'].setValue('3');
      component.form.controls['examRecommendationResult'].setValue(examsRecommendations[2]);

      component.form.controls['examRecommendationOptions'].setValue('1');

      expect(component.form.controls['examRecommendationResult'].value).toBeNull();
    });

    it('shows the exam select when the third option is written without a click', () => {
      const selectsOnScreen = (): number => fixture.nativeElement.querySelectorAll('app-select').length;
      const before = selectsOnScreen();

      component.form.controls['examRecommendationOptions'].setValue('3');
      fixture.detectChanges();

      expect(selectsOnScreen()).toBe(before + 1);
    });
  });

  describe('the summaries', () => {
    it('describe the maximal fixture', () => {
      cambridgeFixtures.find((item) => item.id === 'cambridge-maximal')!.apply(component);

      expect(component['contextSummary']()).toEqual({ studentName: 'Anna Nowak', classKey: classes[6].label });
      expect(component['basicSummary']()).toEqual({
        date: '12.06.2026',
        course: courses[5],
        teachers: `${teachers[0]}, ${teachers[3]}`,
      });
      expect(component['resultsSummary']()).toEqual({ examType: 'A2 Key for Schools', testCount: 8 });
      expect(component['recommendationSummaryKey']()).toBe('cambridgeForm.summary.recommendationTakeExam');
      expect(component['signatureSummary']()).toBe('BRITANNIA — Regina Raczyńska');
    });

    it('show no exam type and no tests on an untouched form', () => {
      expect(component['resultsSummary']()).toEqual({ examType: '', testCount: 0 });
      expect(component['recommendationSummaryKey']()).toBe('');
    });
  });
});

/**
 * The S-15 seam (`cambridge-csv-import`, phase 2): one complete report written into the form and read
 * back, the group settings, and what a group hides.
 */
describe('CambridgeReportComponent — the CSV group seam', () => {
  const PINNED_TODAY = new Date(2026, 5, 12);

  let component: CambridgeReportComponent;
  let fixture: ComponentFixture<CambridgeReportComponent>;
  let dialogOpen: jasmine.Spy;

  const studentsOf = (csv: string, fileName: string): ImportedCambridgeStudent[] => {
    const result = readCambridgeCsv(csv);

    if (!result.ok) {
      throw new Error(`fixture ${fileName} was refused: ${result.errorKey}`);
    }

    return result.students;
  };

  const yle = (): ImportedCambridgeStudent[] => studentsOf(YLE_CSV, 'yle.csv');
  const a2b1 = (): ImportedCambridgeStudent[] => studentsOf(A2_B1_CSV, 'a2-b1.csv');
  const b2c1 = (): ImportedCambridgeStudent[] => studentsOf(B2_C1_CSV, 'b2-c1.csv');

  const rows = (arrayName: string): FormArray => component.form.get(arrayName) as FormArray;

  beforeEach(async () => {
    dialogOpen = jasmine.createSpy('open').and.callFake(() => ({ afterClosed: () => of(true) }));

    await TestBed.configureTestingModule({
      imports: [CambridgeReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
        { provide: TODAY, useValue: () => new Date(PINNED_TODAY) },
        { provide: MatDialog, useValue: { open: dialogOpen } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CambridgeReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('writeReport and readReport', () => {
    [
      { name: 'YLE STARTERS', student: () => yle()[0] },
      { name: 'YLE MOVERS', student: () => yle()[1] },
      { name: 'A2-B1 with an unmarked Speaking', student: () => a2b1()[0] },
      { name: 'B2-C1 with five parts', student: () => b2c1()[0] },
    ].forEach(({ name, student }) => {
      it(`gives back the ${name} report it was given`, () => {
        const report: CambridgeReportValue = student().report;

        component.writeReport(report);

        expect(component.readReport()).toEqual(report);
      });
    });

    it('leaves nothing of the previous student', () => {
      component.writeReport(b2c1()[0].report);
      component.addNextComment();

      const next: CambridgeReportValue = yle()[1].report;
      component.writeReport(next);

      expect(component.readReport()).toEqual(next);
      expect(rows('listeningB2C1Array').length).toBe(0);
    });

    it('shows the skills of the written exam type without the exam-type dialog', () => {
      component.examTypeChoice.setValue(ExamTypes.B2_FIRST);
      rows('listeningB2C1Array').at(0).patchValue({ score: 80 });

      component.writeReport(a2b1()[0].report);

      expect(dialogOpen).not.toHaveBeenCalled();
      expect(component.examTypeChoice.value).toBe(ExamTypes.A2_KEY);
      expect(component.selectedExamGroup().map((skill: ExamSkill) => skill.arrayName)).toEqual([
        'listeningA2B1Array',
        'readingA2B1Array',
        'writingA2B1Array',
        'speakingA2B1Array',
      ]);
    });

    it('keeps a decision from the file that the score would not propose', () => {
      const report: CambridgeReportValue = a2b1()[0].report;
      report.listeningA2B1Array = [{ date: new Date(2026, 5, 10), score: 95, result: resultOfExam[4] }];

      component.writeReport(report);

      expect(rows('listeningA2B1Array').at(0).value.result).toBe(resultOfExam[4]);
    });

    it('keeps the recommended exam with the third option, after a form that held the first', () => {
      component.form.controls['examRecommendationOptions'].setValue('1');
      const report: CambridgeReportValue = yle()[0].report;

      component.writeReport(report);

      expect(component.form.controls['examRecommendationOptions'].value).toBe('3');
      expect(component.form.controls['examRecommendationResult'].value).toBe(report.examRecommendationResult);
      expect(report.examRecommendationResult).not.toBeNull();
    });

    it('clears the recommended exam with the first option', () => {
      component.writeReport(yle()[0].report);
      const report: CambridgeReportValue = {
        ...yle()[1].report,
        examRecommendationOptions: '1',
        examRecommendationResult: null,
      };

      component.writeReport(report);

      expect(component.form.controls['examRecommendationResult'].value).toBeNull();
    });

    it('marks the form dirty, so leaving an open group asks', () => {
      component.writeReport(yle()[0].report);

      expect(component.form.dirty).toBeTrue();
    });
  });

  describe('while a group is open', () => {
    const openGroup = (): CambridgeGroup => {
      const group = new CambridgeGroup('yle.csv', yle());
      component.group.set(group);
      component.writeReport(group.students[0].report);
      fixture.detectChanges();

      return group;
    };

    // S-22: in a group the student's PDF button is on the overview's bottom bar.
    const downloadButton = (): HTMLButtonElement | null =>
      fixture.nativeElement.querySelector('.student-bar .group-pdf button') as HTMLButtonElement | null;

    it('shows neither the student picker nor the template panel', () => {
      openGroup();

      expect(fixture.debugElement.query(By.directive(StudentPickerComponent))).toBeNull();
      expect(fixture.debugElement.query(By.directive(TemplatePanelComponent))).toBeNull();
    });

    it('offers the PDF of a student who is not skipped', () => {
      openGroup();

      expect(downloadButton()).not.toBeNull();
      expect(downloadButton()!.disabled).toBeFalse();
    });

    it('puts the PDF button on the bottom bar, outside the form, and draws no floating one', () => {
      openGroup();

      expect(downloadButton()).not.toBeNull();
      expect(downloadButton()!.type).toBe('button');
      expect(fixture.nativeElement.querySelector('form .generate-btn')).toBeNull();
      expect(fixture.nativeElement.querySelector('.generate-btn')).toBeNull();
      expect(fixture.nativeElement.querySelector('.report--single')).toBeNull();
    });

    it('downloads the student on screen from the bar', () => {
      openGroup();
      const generate = spyOn(component, 'generatePDF');

      downloadButton()!.click();

      expect(generate).toHaveBeenCalledOnceWith(component.form);
    });

    it('puts the name and class at the top of "Basic information", with no context card or toggle', () => {
      openGroup();

      const element: HTMLElement = fixture.nativeElement;
      const basic: Element = element.querySelector('app-report-section')!;
      expect(element.querySelector('app-report-context')).toBeNull();
      expect(element.querySelector('.identity-toggle')).toBeNull();
      expect(basic.querySelector('[formcontrolname="studentName"]')).not.toBeNull();
      expect(basic.querySelector('[formcontrolname="class"]')).not.toBeNull();
      expect(element.querySelectorAll('[formcontrolname="studentName"]').length).toBe(1);
    });

    it('keeps the name and class in the context card of a single report', () => {
      const element: HTMLElement = fixture.nativeElement;

      expect(element.querySelector('app-report-context [formcontrolname="studentName"]')).not.toBeNull();
      expect(element.querySelector('app-report-section [formcontrolname="studentName"]')).toBeNull();
    });

    it('keeps the floating button for a single report once the group is closed', () => {
      openGroup();

      component.group.set(null);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('form .generate-btn button')).not.toBeNull();
      expect(fixture.nativeElement.querySelector('.group-pdf')).toBeNull();
    });

    it('offers no PDF for a skipped student, and offers it again once restored', () => {
      const group = openGroup();

      group.skipped.set(new Set([0]));
      fixture.detectChanges();

      expect(downloadButton()).toBeNull();

      group.skipped.set(new Set());
      fixture.detectChanges();

      expect(downloadButton()).not.toBeNull();
    });

    it('offers the CSV upload in the context strip of a single report only', () => {
      expect(fixture.nativeElement.querySelector('app-csv-upload')).not.toBeNull();

      openGroup();

      expect(fixture.nativeElement.querySelector('app-csv-upload')).toBeNull();
      expect(fixture.nativeElement.querySelector('app-cambridge-group-overview')).not.toBeNull();
    });

    it('shows the picker and the template panel again once the group is closed', () => {
      openGroup();

      component.group.set(null);
      fixture.detectChanges();

      expect(fixture.debugElement.query(By.directive(StudentPickerComponent))).not.toBeNull();
      expect(fixture.debugElement.query(By.directive(TemplatePanelComponent))).not.toBeNull();
    });
  });
  describe('a file without report dates (#163)', () => {
    const dateWarning: ImportWarning = { field: WARNING_KEYS.date, original: '10.06.2026' };
    const undated = (): ImportedCambridgeStudent[] =>
      yle().map((student: ImportedCambridgeStudent) => ({
        ...student,
        warnings: [dateWarning],
        report: { ...student.report, date: null },
      }));
    const open = (students: ImportedCambridgeStudent[] = undated()): CambridgeGroup => {
      component.openGroup({ fileName: 'yle.csv', students });

      return component.group()!;
    };
    const asJson = (definition: unknown): string => JSON.stringify(definition);

    it("prints today's date in every student's PDF", () => {
      const { documents } = open().collectPdfs();

      expect(documents.length).toBe(undated().length);
      documents.forEach(({ document }: GroupPdfDocument) => {
        expect(asJson(document.definition)).toContain('{"text":"12.06.2026"}');
        expect(asJson(document.definition)).not.toContain('1970');
      });
    });

    it('leaves the field empty for each student, over the date the blank form opened with', () => {
      const group: CambridgeGroup = open();
      expect(component.form.controls['date'].value).toBeNull();

      group.select(1);
      expect(component.form.controls['date'].value).toBeNull();

      group.select(0);
      expect(group.reports().map((report: CambridgeReportValue) => report.date)).toEqual(undated().map(() => null));
    });

    it('keeps the date warning open and reports no difference in the shared date', () => {
      const group: CambridgeGroup = open();
      group.select(1);

      expect(group.openWarnings().every((warnings: ImportWarning[]) => warnings.includes(dateWarning))).toBeTrue();
      expect(group.sharedSettings().settings.date).toBeNull();
      expect(group.sharedSettings().differing.has('date')).toBeFalse();
    });

    it('takes a date the teacher chose, even today, and settles the warning', () => {
      const group: CambridgeGroup = open();

      component.form.controls['date'].setValue(new Date(PINNED_TODAY));

      expect(component.readReport().date).toEqual(PINNED_TODAY);
      expect(group.selectedWarnings()).toEqual([]);
    });

    it("does not carry one student's date to a student without one", () => {
      const [first, second] = undated();
      const group: CambridgeGroup = open([
        { ...first, report: { ...first.report, date: new Date(2026, 4, 5) } },
        second,
      ]);

      group.select(1);

      expect(component.form.controls['date'].value).toBeNull();
      expect(group.reports()[0].date).toEqual(new Date(2026, 4, 5));
    });
  });

  describe('a file read for the group', () => {
    const file = () => ({ fileName: 'yle.csv', students: yle() });

    it('opens the group at once over an untouched form and shows the first student', async () => {
      await component.onFileLoaded(file());
      fixture.detectChanges();

      expect(dialogOpen).not.toHaveBeenCalled();
      expect(component.group()?.fileName).toBe('yle.csv');
      expect(component.form.controls['studentName'].value).toBe('Anna Alaniak');
      expect(component.form.dirty).toBeTrue();
      expect(component.unsavedCopy()?.titleKey).toBe('cambridgeGroup.leave.title');
    });

    it('asks before it replaces a report the teacher typed, and keeps the report on cancel', async () => {
      component.form.controls['studentName'].setValue('Jan Wpisany');
      component.form.markAsDirty();
      dialogOpen.and.returnValue({ afterClosed: () => of(false) });

      await component.onFileLoaded(file());

      expect(dialogOpen).toHaveBeenCalledTimes(1);
      expect(dialogOpen.calls.mostRecent().args[1].data.titleKey).toBe('cambridgeGroup.replace.title');
      expect(component.group()).toBeNull();
      expect(component.form.controls['studentName'].value).toBe('Jan Wpisany');
    });

    it('replaces a typed report after the confirmation', async () => {
      component.form.controls['studentName'].setValue('Jan Wpisany');
      component.form.markAsDirty();

      await component.onFileLoaded(file());

      expect(component.form.controls['studentName'].value).toBe('Anna Alaniak');
    });

    it('keeps an edit of a student when the teacher goes to another and back', async () => {
      await component.onFileLoaded(file());
      const group = component.group()!;

      component.form.controls['studentName'].setValue('Anna Poprawiona');
      group.select(1);

      expect(component.form.controls['studentName'].value).toBe('Asia Nowak');
      expect(component.form.controls['typeOfExam'].value).toBe(ExamTypes.MOVERS);

      group.select(0);

      expect(component.form.controls['studentName'].value).toBe('Anna Poprawiona');
      expect(component.form.controls['typeOfExam'].value).toBe(ExamTypes.STARTERS);
    });

    it('closes the group after the same question as leaving, back to a blank single report', async () => {
      await component.onFileLoaded(file());

      expect(await component.closeGroup()).toBeTrue();
      fixture.detectChanges();

      expect(dialogOpen.calls.mostRecent().args[1].data.titleKey).toBe('cambridgeGroup.leave.title');
      expect(component.group()).toBeNull();
      expect(component.form.controls['studentName'].value).toBeNull();
      expect(component.form.controls['typeOfExam'].value).toBeNull();
      expect(component.form.controls['date'].value).toEqual(PINNED_TODAY);
      expect(component.collectTemplateFields().date).toBeNull();
      expect(rows('listeningA1Array').length).toBe(0);
      expect(component.form.dirty).toBeFalse();
      expect(component.unsavedCopy()).toBeNull();
    });

    it('keeps the group open when closing is refused', async () => {
      await component.onFileLoaded(file());
      dialogOpen.and.returnValue({ afterClosed: () => of(undefined) });

      expect(await component.closeGroup()).toBeFalse();
      expect(component.group()).not.toBeNull();
    });
  });
});

describe('CambridgeReportComponent — the live PDF preview and why "Generuj PDF" is disabled (S-20)', () => {
  let component: CambridgeReportComponent;
  let fixture: ComponentFixture<CambridgeReportComponent>;
  let preview: PdfPreviewService;

  const missing = (): string[] => (component as unknown as { missingForPdf: () => string[] }).missingForPdf();
  const description = (): HTMLElement | null => fixture.nativeElement.querySelector('#cambridge-pdf-missing');
  const download = (): HTMLButtonElement => fixture.nativeElement.querySelector('.generate-btn button');
  const yleFile = () => {
    const result = readCambridgeCsv(YLE_CSV);

    if (!result.ok) {
      throw new Error(`fixture yle.csv was refused: ${result.errorKey}`);
    }

    return { fileName: 'yle.csv', students: result.students };
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CambridgeReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(true) }) } },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pl', {
      cambridgeForm: { missingForPdf: 'Uzupełnij: {{fields}}' },
      nameAndLastNameStudent: 'Imię i nazwisko ucznia',
    });
    translate.use('pl');

    preview = TestBed.inject(PdfPreviewService);
    fixture = TestBed.createComponent(CambridgeReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('the preview', () => {
    it('registers on init, with a definition on a blank form', () => {
      expect(preview.available()).toBeTrue();
      expect(preview.definition()).toEqual(component.pdfDefinition(component.form));
    });

    it('follows the form', () => {
      cambridgeFixtures[0].apply(component);

      expect(preview.definition()).toEqual(component.pdfDefinition(component.form));
    });

    it('is gone while a group is open and back once it is closed', async () => {
      await component.onFileLoaded(yleFile());

      expect(component.group()).not.toBeNull();
      expect(preview.available()).toBeFalse();

      expect(await component.closeGroup()).toBeTrue();

      expect(preview.available()).toBeTrue();
      expect(preview.definition()).toEqual(component.pdfDefinition(component.form));
    });

    it('clears on destroy', () => {
      fixture.destroy();

      expect(preview.available()).toBeFalse();
    });

    it('does not take away a preview another report registered after it', () => {
      const other = signal<unknown>({ content: [] });
      preview.register(other);

      fixture.destroy();

      expect(preview.available()).toBeTrue();
    });
  });

  describe('the button', () => {
    it('names the empty student name on a blank form', () => {
      expect(missing()).toEqual(['nameAndLastNameStudent']);
      expect(description()!.textContent!.trim()).toBe('Uzupełnij: Imię i nazwisko ucznia');
      expect(download().getAttribute('aria-describedby')).toBe('cambridge-pdf-missing');
      expect(download().disabled).toBeTrue();
    });

    it('covers every required control of the form', () => {
      const required: string[] = Object.keys(component.form.controls).filter((name: string) =>
        component.form.controls[name].hasValidator(Validators.required)
      );

      expect(required).toEqual(['studentName']);
    });

    it('says nothing once a name is typed', () => {
      component.form.controls['studentName'].setValue('Jan Kowalski');
      fixture.detectChanges();

      expect(missing()).toEqual([]);
      expect(description()).toBeNull();
      expect(download().hasAttribute('aria-describedby')).toBeFalse();
      expect(download().disabled).toBeFalse();
    });
  });
});

/**
 * PDF equivalence of an imported student (S-15, FR-025): the document definition of a report written
 * by `writeReport` equals the one of the same values typed in the fixture way (`addNextExamTerm`, then
 * `patchValue`). The imported side starts from another student on purpose, so a value the seam failed
 * to overwrite or clear would reach its PDF. Compared as JSON: pdfmake layouts carry closures.
 */
describe('CambridgeReportComponent — PDF of an imported student', () => {
  let originalTimeout: number;

  const create = (): CambridgeReportComponent => {
    const created = TestBed.createComponent(CambridgeReportComponent);
    created.detectChanges();

    return created.componentInstance;
  };

  const firstStudent = (csv: string): CambridgeReportValue => {
    const result = readCambridgeCsv(csv);

    if (!result.ok) {
      throw new Error(result.errorKey);
    }

    return result.students[0].report;
  };

  /** The fixture pattern: rows first, through the component's own builders, then one patch. */
  const typeIn = (component: CambridgeReportComponent, report: CambridgeReportValue): void => {
    (Object.keys(report) as (keyof CambridgeReportValue)[])
      .filter((key) => key.endsWith('Array'))
      .forEach((arrayName) => (report[arrayName] as unknown[]).forEach(() => component.addNextExamTerm(arrayName)));
    report.comments.forEach(() => component.addNextComment());

    component.form.patchValue(report);
  };

  const pdf = (component: CambridgeReportComponent): string =>
    JSON.stringify(capturePdfDefinition(() => component.generatePDF(component.form)));

  beforeEach(async () => {
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [CambridgeReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
        { provide: TODAY, useValue: () => new Date(2026, 5, 12) },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  [
    { name: 'YLE', csv: YLE_CSV, other: B2_C1_CSV },
    { name: 'A2-B1', csv: A2_B1_CSV, other: YLE_CSV },
    { name: 'B2-C1', csv: B2_C1_CSV, other: A2_B1_CSV },
  ].forEach(({ name, csv, other }) => {
    it(`prints the first ${name} student the same as the same values typed in`, () => {
      const byHand = create();
      typeIn(byHand, firstStudent(csv));

      const imported = create();
      imported.writeReport(firstStudent(other));
      imported.writeReport(firstStudent(csv));

      expect(pdf(imported)).toEqual(pdf(byHand));
    });
  });

  /**
   * S-16: the group download prints every student through the same builder as the single button.
   * Each collected definition equals `pdfDocument` of the same student selected on screen.
   */
  [
    { name: 'YLE', csv: YLE_CSV },
    { name: 'A2-B1', csv: A2_B1_CSV },
    { name: 'B2-C1', csv: B2_C1_CSV },
  ].forEach(({ name, csv }) => {
    it(`collects every ${name} student's PDF the same as printing them one by one`, () => {
      const result = readCambridgeCsv(csv);

      if (!result.ok) {
        throw new Error(result.errorKey);
      }

      const component = create();
      component.openGroup({ fileName: `${name}.csv`, students: result.students });
      const group: CambridgeGroup = component.group()!;

      const { documents, unnamed } = group.collectPdfs();

      expect(unnamed).toEqual([]);
      expect(documents.length).toBe(result.students.length);
      expect(group.selectedIndex()).toBe(0);
      expect(component.form.controls['studentName'].value).toBe(result.students[0].report.studentName);

      documents.forEach((collected: GroupPdfDocument) => {
        group.select(collected.index);
        const printed: CambridgePdfDocument = component.pdfDocument(component.form);

        expect(collected.document.fileName).toBe(printed.fileName);
        expect(JSON.stringify(collected.document.definition)).toEqual(JSON.stringify(printed.definition));
      });
    });
  });

  it('prints an unmarked part as its date with no score and no decision', () => {
    const report: CambridgeReportValue = firstStudent(A2_B1_CSV);
    const speaking = report.speakingA2B1Array[0];

    expect(speaking.date).not.toBeNull();
    expect(speaking.score).toBeNull();

    const imported = create();
    imported.writeReport(report);

    const unmarkedRow: string = JSON.stringify([
      { text: speaking.date!.toLocaleDateString('pl-PL'), alignment: 'center' },
      { text: '-', alignment: 'center' },
      { text: '-', alignment: 'center', noWrap: true },
    ]).slice(1, -1);

    expect(pdf(imported)).toContain(unmarkedRow);
  });
});

describe('CambridgeReportComponent — "Generuj PDF" on a phone (S-28)', () => {
  let component: CambridgeReportComponent;
  let fixture: ComponentFixture<CambridgeReportComponent>;
  let isPhone: WritableSignal<boolean>;

  const offer = (): PdfDownload | null => TestBed.inject(PdfDownloadService).current();

  beforeEach(async () => {
    isPhone = signal(true);
    await TestBed.configureTestingModule({
      imports: [CambridgeReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
        { provide: LayoutService, useValue: { isDesktop: signal(false), isPhone } },
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(true) }) } },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pl', {
      cambridgeForm: { missingForPdf: 'Uzupełnij: {{fields}}' },
      nameAndLastNameStudent: 'Imię i nazwisko ucznia',
    });
    translate.use('pl');

    fixture = TestBed.createComponent(CambridgeReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('hands over a disabled download that names the missing fields, and draws no button of its own', () => {
    expect(offer()!.disabled).toBeTrue();
    expect(offer()!.missingMessage).toContain('Uzupełnij: Imię i nazwisko ucznia');
    expect(fixture.nativeElement.querySelector('.generate-btn')).toBeNull();
  });

  it('takes the download back on destroy', () => {
    fixture.destroy();

    expect(offer()).toBeNull();
  });

  it('draws its own button again from 640 px', () => {
    isPhone.set(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.generate-btn button')).not.toBeNull();
  });

  it('enables the download once the form is complete, and it builds the PDF', () => {
    const generate = spyOn(component, 'generatePDF');

    cambridgeFixtures[0].apply(component);

    expect(offer()!.disabled).toBeFalse();
    expect(offer()!.missingMessage).toBe('');

    offer()!.download();

    expect(generate).toHaveBeenCalledOnceWith(component.form);
  });

  describe('in a group', () => {
    const openGroup = (): void => {
      const result = readCambridgeCsv(YLE_CSV);

      if (!result.ok) {
        throw new Error(`fixture yle.csv was refused: ${result.errorKey}`);
      }

      component.openGroup({ fileName: 'yle.csv', students: result.students });
      fixture.detectChanges();
    };
    const click = (selector: string): void => {
      fixture.nativeElement.querySelector(selector).click();
      fixture.detectChanges();
    };

    it('offers nothing over the list, and the download of the student once one is open', () => {
      openGroup();

      expect(offer()).toBeNull();

      click('.entry');

      expect(offer()!.disabled).toBeFalse();
      expect(fixture.nativeElement.querySelector('.group-pdf button')).toBeNull();

      // The bar's first button is the arrow back to the list.
      click('.student-bar .icon-button');

      expect(offer()).toBeNull();
    });

    it('offers nothing for a skipped student, and offers it again once restored', () => {
      openGroup();
      click('.entry');

      component.group()!.skip();

      expect(component.group()!.selectedSkipped()).toBeTrue();
      expect(offer()).toBeNull();

      component.group()!.restore();

      expect(offer()).not.toBeNull();
    });

    it('starts the next group on the list, and offers a single report again once it is closed', async () => {
      openGroup();
      click('.entry');

      expect(await component.closeGroup()).toBeTrue();
      fixture.detectChanges();

      expect(offer()!.disabled).toBeTrue();

      openGroup();

      expect(offer()).toBeNull();
    });
  });
});
