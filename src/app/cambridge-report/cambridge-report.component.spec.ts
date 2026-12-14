import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { FormArray, FormGroup } from '@angular/forms';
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
        expect(rows(arrayName).length).withContext(arrayName).toBe(A2B1.includes(arrayName) ? 1 : 0);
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
