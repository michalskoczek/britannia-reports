import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { FormArray, Validators } from '@angular/forms';
import { TranslateService } from '@ngx-translate/core';

import { SemestrReportComponent } from './semestr-report.component';
import { translateTestingProviders } from '../shared/testing/translate-testing';
import { semestrReportTestingProviders } from '../shared/testing/semestr-report-testing';
import { semestrFixtures } from '../shared/testing/pdf-fidelity/fixtures/semestr-report.fixture';
import { semestrEdgeFixtures } from '../shared/testing/pdf-fidelity/fixtures/edge/semestr-report.edge.fixture';
import { capturePdfDefinition, renderToBlob } from '../shared/testing/pdf-fidelity/render-pdf';
import { ReportTemplateFields } from '../model/report-template.interface';
import { additionalExamInformations } from '../shared/exams';
import { StudentIdentity } from '../model/student.interface';
import {
  PER_STUDENT_FIELDS,
  STUDENT_IDENTITY_FIELDS,
  TEMPLATE_DOMAIN,
  TEMPLATE_DOMAIN_DEFAULTS,
  UNREACHABLE_FIELDS,
} from '../templates/template-domain';
import { STUDENT_IDENTITY_DEFAULTS } from '../students/student-domain';
import { ReportType } from '../shared/enum/report-type.enum';
import { Sex } from '../shared/enum/sex.enum';
import { PdfDownload, PdfDownloadService } from '../shell/pdf-download.service';
import { PdfPreviewService } from '../shell/pdf-preview.service';
import { LayoutService } from '../shared/services/layout.service';
import { sexes } from '../shared/select-values';
import {
  behaviourMarks,
  frequencyMarks,
  homeworksMarks,
  involvementMarks,
  Marks,
  prepareToLectureMarks,
  pronunciationMarks,
  vocabularyMarks,
} from '../shared/marks';

describe('SemestrReportComponent — PDF fidelity smoke', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;
  let originalTimeout: number;

  beforeEach(async () => {
    // Each case embeds the Roboto VFS and the base64 logo, which overruns Jasmine's 5s default.
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  semestrFixtures.forEach((reportFixture) => {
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
 * The builder split of `semester-pdf-preview` (S-17): `pdfDefinition` is the one builder, `generatePDF`
 * downloads it and the live preview renders it. The preview runs on every form state, so a blank form
 * must build and render; a complete one must give the download exactly the definition it had.
 */
describe('SemestrReportComponent — pdfDefinition', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;
  let originalTimeout: number;

  beforeEach(async () => {
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  it('builds a renderable definition from a blank form', async () => {
    let definition: unknown;

    expect(() => (definition = component.pdfDefinition(component.form))).not.toThrow();

    const blob = await renderToBlob(definition);

    expect(await blob.slice(0, 4).text()).toBe('%PDF');
  });

  it('leaves the shared exam information list as text after a render', async () => {
    // pdfmake replaces the items of a list it renders; the Cambridge builder reads the same list, and its
    // live preview cannot copy a definition holding pdfmake's layout functions (S-20)
    await renderToBlob(component.pdfDefinition(component.form));

    expect(additionalExamInformations.every((item: unknown) => typeof item === 'string')).toBeTrue();
  });

  semestrFixtures.forEach((reportFixture) => {
    it(`gives the download the same definition for "${reportFixture.id}"`, () => {
      reportFixture.apply(component);

      const downloaded = capturePdfDefinition(() => component.generatePDF(component.form));

      expect(component.pdfDefinition(component.form)).toEqual(downloaded);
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
 * There is deliberately no untouched-form case here. Nine controls are required and the download
 * button is `[disabled]="form.invalid"`, so an untouched form is not downloadable; asserting it
 * would only prove that this spec bypasses the gate, which it does. Phase 4's gate assertions are
 * what hold that premise in place.
 */
describe('SemestrReportComponent — reachable edge states', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;
  let originalTimeout: number;

  beforeEach(async () => {
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  semestrEdgeFixtures.forEach((reportFixture) => {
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
 * `semestr-report.edge.fixture.ts` sets the nine required controls as its floor and gives the reason
 * in prose: those nine carry validators, and the download button is `[disabled]="form.invalid"`
 * (`semestr-report.component.html:408`), so an untouched form is not downloadable. Every spec above
 * calls `generatePDF` directly and walks straight past that gate — which means nothing above would
 * notice if the gate went away. The floor would quietly become a state a teacher *can* reach, and the
 * suite would stay green while the input space widened underneath it.
 *
 * These two assertions are what make that noticeable. They read the *rendered* control rather than the
 * binding text, so it is removing the disabled behaviour that turns them red, not respelling it.
 */
describe('SemestrReportComponent — the submit gate', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('starts invalid on an untouched form', () => {
    // `reportType` defaults to `TRIMESTER` and so satisfies its own validator from the start; the
    // other eight are what hold this.
    expect(component.form.invalid).toBeTrue();
  });

  it('renders the download control disabled while the form is invalid', () => {
    const download = fixture.nativeElement.querySelector('.generate-btn button') as HTMLButtonElement | null;

    expect(download).not.toBeNull();
    expect(download!.disabled).toBeTrue();
  });
});

describe('SemestrReportComponent — why "Generuj PDF" is disabled (FR-023)', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;

  const missing = (): string[] => (component as unknown as { missingForPdf: () => string[] }).missingForPdf();
  const description = (): HTMLElement | null => fixture.nativeElement.querySelector('#semester-pdf-missing');
  const download = (): HTMLButtonElement => fixture.nativeElement.querySelector('.generate-btn button');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pl', {
      semesterForm: { period: 'Okres', missingForPdf: 'Uzupełnij: {{fields}}' },
      nameAndLastNameStudent: 'Imię i nazwisko ucznia',
      maleFemale: 'Uczeń/Uczennica',
      pronunciation: 'Wymowa',
      vocabulary: 'Słownictwo',
      preparationForClasses: 'Przygotowanie do zajęć',
      homework: 'Prace domowe',
      engagement: 'Zaangażowanie',
      behaviourInClass: 'Zachowanie',
    });
    translate.use('pl');

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('names the eight empty required fields of a blank form, in form order', () => {
    expect(missing()).toEqual([
      'nameAndLastNameStudent',
      'maleFemale',
      'pronunciation',
      'vocabulary',
      'preparationForClasses',
      'homework',
      'engagement',
      'behaviourInClass',
    ]);
    expect(description()!.textContent!.trim()).toBe(
      'Uzupełnij: Imię i nazwisko ucznia, Uczeń/Uczennica, Wymowa, Słownictwo, Przygotowanie do zajęć, ' +
        'Prace domowe, Zaangażowanie, Zachowanie'
    );
    expect(download().getAttribute('aria-describedby')).toBe('semester-pdf-missing');
  });

  it('lists exactly the invalid required controls as they change', () => {
    component.form.patchValue({ studentName: 'Jan Kowalski', reportType: null });
    fixture.detectChanges();

    expect(missing()[0]).toBe('semesterForm.period');
    expect(missing()).not.toContain('nameAndLastNameStudent');
    expect(missing().length).toBe(8);
  });

  it('covers every required control of the form', () => {
    const required: string[] = Object.keys(component.form.controls).filter((name: string) =>
      component.form.controls[name].hasValidator(Validators.required)
    );
    required.forEach((name: string) => component.form.controls[name].setValue(null));
    fixture.detectChanges();

    expect(missing().length).toBe(required.length);
  });

  it('says nothing once the form is complete', () => {
    semestrFixtures[0].apply(component);
    fixture.detectChanges();

    expect(component.form.valid).toBeTrue();
    expect(missing()).toEqual([]);
    expect(description()).toBeNull();
    expect(download().hasAttribute('aria-describedby')).toBeFalse();
    expect(download().disabled).toBeFalse();
  });
});

describe('SemestrReportComponent — the live PDF preview (S-17)', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;
  let preview: PdfPreviewService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    preview = TestBed.inject(PdfPreviewService);
    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('registers on init, with a definition on a blank form', () => {
    expect(preview.available()).toBeTrue();
    expect(preview.definition()).toEqual(component.pdfDefinition(component.form));
  });

  it('follows the form', () => {
    semestrFixtures[0].apply(component);

    expect(preview.definition()).toEqual(component.pdfDefinition(component.form));
  });

  it('clears on destroy', () => {
    fixture.destroy();

    expect(preview.available()).toBeFalse();
  });
});

/**
 * The form model is frozen, and the freeze has now survived two changes.
 *
 * It was written for `report-design-refresh` (roadmap `S-05b`), which rewrote all three older report
 * templates without moving, renaming, adding, or removing a single control: the PDF-fidelity fixtures
 * reach the builders through `form.patchValue`, so a renamed control would silently stop being filled
 * while the smoke specs above still pass and still produce a PDF. `S-02` (report templates) then went
 * through it untouched as well — the templates surface is its own component with its own form, and the
 * report exchanges a ten-key payload with it rather than sharing controls.
 *
 * The partition block below is the second half of the guarantee, and it is what `S-04` (student
 * picker) is built on. Every one of the 48 controls belongs to exactly one of four sets: the ten a
 * template owns, the four that identify the student, the twelve that assess them, and the twenty-two
 * no widget can reach. Adding a control, or moving one across that boundary, now fails a test here —
 * instead of quietly letting a template carry one child's grade onto another child's report.
 *
 * If a later change legitimately adds a control, update the expected list *and* the partition in that
 * same change — deliberately, not as a drive-by.
 */
describe('SemestrReportComponent — form model contract', () => {
  const EXPECTED_CONTROLS = [
    'additionalComment',
    'avgMark',
    'behaviour',
    'class',
    'comments',
    'course',
    'date',
    'examRecommendation',
    'examRecommendationAcceptCheckbox',
    'examRecommendationNonCheckbox',
    'examRecommendationOptions',
    'examRecommendationResult',
    'focus',
    'frequency',
    'homeworks',
    'involvement',
    'isExamRecommendation',
    'lead',
    'learningRecommendations',
    'listeningA1Array',
    'listeningA2B1Array',
    'listeningB2C1Array',
    'name',
    'ownEducationMaterial',
    'ownTitleStudentBook',
    'prepareToLecture',
    'pronunciation',
    'readingA2B1Array',
    'readingB2C1Array',
    'realizedMaterial',
    'recommendationToCambridgeExam',
    'recommendations',
    'reportType',
    'respect',
    'sex',
    'signature',
    'speakingA1Array',
    'speakingA2B1Array',
    'speakingB2C1Array',
    'studentBookTitle',
    'studentName',
    'teachers',
    'typeOfExam',
    'useOfEnglishB2C1Array',
    'vocabulary',
    'writingA2B1Array',
    'writingAndReadingA1Array',
    'writingB2C1Array',
  ];

  const EXPECTED_ARRAYS = [
    'comments',
    'listeningA1Array',
    'listeningA2B1Array',
    'listeningB2C1Array',
    'readingA2B1Array',
    'readingB2C1Array',
    'recommendations',
    'speakingA1Array',
    'speakingA2B1Array',
    'speakingB2C1Array',
    'useOfEnglishB2C1Array',
    'writingA2B1Array',
    'writingAndReadingA1Array',
    'writingB2C1Array',
  ];

  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('exposes exactly the expected control names', () => {
    expect(Object.keys(component.form.controls).sort()).toEqual(EXPECTED_CONTROLS);
  });

  it('keeps every expected control a FormArray', () => {
    EXPECTED_ARRAYS.forEach((name) => {
      expect(component.form.get(name)).toBeInstanceOf(FormArray);
    });
  });

  it('declares no FormArray beyond the expected ones', () => {
    const actualArrays = Object.keys(component.form.controls)
      .filter((name) => component.form.get(name) instanceof FormArray)
      .sort();

    expect(actualArrays).toEqual(EXPECTED_ARRAYS);
  });

  describe('the template field-domain partition', () => {
    const SETS: Record<string, readonly string[]> = {
      TEMPLATE_DOMAIN,
      STUDENT_IDENTITY_FIELDS,
      PER_STUDENT_FIELDS,
      UNREACHABLE_FIELDS,
    };

    it('sizes each set as declared — 10 + 4 + 12 + 22 = 48', () => {
      expect(TEMPLATE_DOMAIN.length).toBe(10);
      expect(STUDENT_IDENTITY_FIELDS.length).toBe(4);
      expect(PER_STUDENT_FIELDS.length).toBe(12);
      expect(UNREACHABLE_FIELDS.length).toBe(22);
    });

    it('keeps the four sets pairwise disjoint', () => {
      const names = Object.keys(SETS);

      names.forEach((left, index) => {
        names.slice(index + 1).forEach((right) => {
          const shared = SETS[left].filter((field) => SETS[right].includes(field));

          expect(shared)
            .withContext(`${left} and ${right} both claim: ${shared.join(', ')}`)
            .toEqual([]);
        });
      });
    });

    it('covers every control of the form exactly once', () => {
      const partition = Object.values(SETS).flat().sort();

      // Sorted-array equality catches a duplicate *within* one set too, which a
      // Set-based comparison would silently absorb.
      expect(partition).toEqual(Object.keys(component.form.controls).sort());
    });

    it('declares defaults that match the ones the form is built with', () => {
      // A drifted default would make "is this template empty" and "would applying
      // this clear something" both wrong, in the same direction, silently.
      // The date is the exception: a fresh form shows today's, which a template stores as no date.
      expect(component.form.get('date')!.value).toBeInstanceOf(Date);

      TEMPLATE_DOMAIN.filter((field) => field !== 'date').forEach((field) => {
        expect(component.form.get(field)!.value)
          .withContext(`default for ${field}`)
          .toEqual(TEMPLATE_DOMAIN_DEFAULTS[field]);
      });
    });
  });
});

/**
 * The two methods that translate between the report's 48 controls and the ten-key payload
 * `app-template-panel` exchanges with it.
 *
 * The panel is covered by its own spec; what is checked here is the half that only the report can get
 * wrong — reading exactly the domain and nothing else, writing it back without disturbing the other
 * 38 controls, and keeping the two visibility booleans in agreement with what was written. The last
 * one is the load-bearing case: `studentBookTitle` and `ownTitleStudentBook` live in `form` but render
 * behind booleans that do not, so a value applied behind a hidden field still reaches the PDF.
 */
describe('SemestrReportComponent — template collect and apply', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;

  const fields = (overrides: Partial<ReportTemplateFields> = {}): ReportTemplateFields => ({
    ...TEMPLATE_DOMAIN_DEFAULTS,
    ...overrides,
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('collect', () => {
    it('reads the domain and reports the form`s own defaults as an empty template', () => {
      expect(component.collectTemplateFields()).toEqual(fields());
    });

    it('reads only the domain, whatever else the teacher filled in', () => {
      component.form.patchValue({
        course: 'A2',
        realizedMaterial: 'Units 1-8',
        studentName: 'Jan Kowalski',
        sex: 'chłopiec',
        pronunciation: 'X mówi wyraźnie',
        avgMark: '5',
      });

      expect(component.collectTemplateFields()).toEqual(fields({ course: 'A2', realizedMaterial: 'Units 1-8' }));
    });

    it('stores the date as a calendar date rather than the adapter`s own type', () => {
      component.form.patchValue({ date: new Date(2026, 5, 12) });

      expect(component.collectTemplateFields().date).toBe('2026-06-12');
    });

    it('stores the own-materials selection, which leaves the control undefined', () => {
      // The third radio binds no `value`, so the group writes `undefined` over the
      // `true` the handler sets. Firestore rejects `undefined`.
      component.onCheckboxChangeOwnMaterialEducation();
      component.form.get('ownEducationMaterial')!.setValue(undefined);

      expect(component.collectTemplateFields().ownEducationMaterial).toBe(true);
    });
  });

  describe('apply', () => {
    it('writes every domain control, including the ones the template leaves empty', () => {
      component.form.patchValue({ course: 'B1', signature: 'stara stopka' });

      component.applyTemplateFields(fields({ reportType: ReportType.SEMESTER, course: 'A2', teachers: ['Anna'] }));

      expect(component.collectTemplateFields()).toEqual(
        fields({ reportType: ReportType.SEMESTER, course: 'A2', teachers: ['Anna'] })
      );
      expect(component.form.get('signature')!.value).toBeNull();
    });

    it('leaves student identity and every assessment field exactly as they were', () => {
      const untouched = {
        studentName: 'Jan Kowalski',
        name: 'Jan',
        sex: 'chłopiec',
        class: '5',
        pronunciation: 'X mówi wyraźnie',
        avgMark: '5',
        frequency: '95%',
        additionalComment: 'Bardzo dobra praca',
      };

      component.form.patchValue(untouched);

      component.applyTemplateFields(fields({ course: 'A2', realizedMaterial: 'Units 1-8' }));

      Object.entries(untouched).forEach(([control, value]) => {
        expect(component.form.get(control)!.value).withContext(control).toBe(value);
      });
    });

    it('shows the book select when the template carries a book from the list', () => {
      component.applyTemplateFields(fields({ ownEducationMaterial: '1', studentBookTitle: 'Brainy 5' }));
      fixture.detectChanges();

      expect(component.isCheckedBook).toBeTrue();
      expect(component.isCheckedOwnTitle).toBeFalse();
      expect(fixture.nativeElement.querySelector('app-select[formControlName="studentBookTitle"]')).not.toBeNull();
    });

    it('shows the own-title input when the template carries one', () => {
      component.applyTemplateFields(fields({ ownEducationMaterial: '2', ownTitleStudentBook: 'Nasze materiały' }));
      fixture.detectChanges();

      expect(component.isCheckedOwnTitle).toBeTrue();
      expect(component.isCheckedBook).toBeFalse();
      expect(fixture.nativeElement.querySelector('app-input-text[formControlName="ownTitleStudentBook"]')).not.toBeNull();
    });

    it('hides both title fields for an own-materials template and re-checks its radio', () => {
      component.applyTemplateFields(fields({ ownEducationMaterial: '1', studentBookTitle: 'Brainy 5' }));
      component.applyTemplateFields(fields({ ownEducationMaterial: true }));
      fixture.detectChanges();

      expect(component.isCheckedBook).toBeFalse();
      expect(component.isCheckedOwnTitle).toBeFalse();
      expect(component.form.get('studentBookTitle')!.value).toBeNull();
      // `undefined` is what the own-materials radio compares its own absent
      // `value` against — anything else leaves all three radios blank.
      expect(component.form.get('ownEducationMaterial')!.value).toBeUndefined();
    });

    it('never leaves a book title behind a hidden field, even if the radio disagrees', () => {
      // Unreachable through the UI, but a stored document can say it. Showing a
      // field nobody asked for is recoverable; printing a value nobody could see
      // is not.
      component.applyTemplateFields(fields({ ownEducationMaterial: false, studentBookTitle: 'Brainy 5' }));

      expect(component.isCheckedBook).toBeTrue();
    });

    it('round-trips a date through the form boundary and into the PDF`s reading of it', () => {
      component.applyTemplateFields(fields({ date: '2026-06-12' }));

      const value = component.form.get('date')!.value;

      expect(component.collectTemplateFields().date).toBe('2026-06-12');
      // `ReportDate.print` renders `new Date(form.value.date).toLocaleDateString('pl-PL')`.
      expect(new Date(value).toLocaleDateString('pl-PL')).toBe('12.06.2026');
    });

    it('keeps `isChecked` alone — it gates a per-student field', () => {
      component.onCheckboxChange();

      component.applyTemplateFields(fields({ isExamRecommendation: true }));

      expect(component.isChecked).toBeTrue();
    });
  });
});

/**
 * The other half of the partition: the two methods `app-student-picker` exchanges
 * a `StudentIdentity` with (FR-013).
 *
 * The panel is covered by its own spec. What is checked here is the half only the
 * report can get wrong — that a pick lands in exactly the four identity controls
 * and nowhere else. That disjointness is not a nicety: the twelve
 * `PER_STUDENT_FIELDS` are the marks, and a picker that could reach one of them
 * would put a judgement about one child onto another child's report.
 */
describe('SemestrReportComponent — student identity collect and apply', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;

  const jan: StudentIdentity = {
    studentName: 'Jan Kowalski',
    name: 'Jaś',
    sex: Sex.MALE,
    class: 'Klasa 5 szkoły podstawowej',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('collect', () => {
    it('reads a blank form as the roster`s own defaults', () => {
      // `studentName` is the coerced one: its control starts at `null` while
      // `StudentIdentity` types it as `string`. Without that coercion a blank form
      // would report the name as a field a pick is about to overwrite.
      expect(component.collectStudentIdentity()).toEqual(STUDENT_IDENTITY_DEFAULTS);
    });

    it('reads only the identity fields, whatever else the teacher filled in', () => {
      component.form.patchValue({
        ...jan,
        course: 'A2',
        pronunciation: 'X mówi wyraźnie',
        avgMark: '5',
      });

      expect(component.collectStudentIdentity()).toEqual(jan);
    });
  });

  describe('apply', () => {
    it('writes exactly the four identity controls and no others', () => {
      const before: Record<string, unknown> = {};

      [...TEMPLATE_DOMAIN, ...PER_STUDENT_FIELDS].forEach((field: string) => {
        before[field] = component.form.get(field)!.value;
      });

      component.applyStudentIdentity(jan);

      STUDENT_IDENTITY_FIELDS.forEach((field: string) => {
        expect(component.form.get(field)!.value)
          .withContext(field)
          .toBe(jan[field as keyof StudentIdentity]);
      });

      Object.entries(before).forEach(([field, value]: [string, unknown]) => {
        expect(component.form.get(field)!.value).withContext(field).toEqual(value);
      });
    });

    it('leaves a filled template and every assessment field exactly as they were', () => {
      const untouched = {
        course: 'A2',
        realizedMaterial: 'Units 1-8',
        signature: 'Anna Kowalska',
        pronunciation: 'X mówi wyraźnie',
        vocabulary: 'X zna wiele słów',
        avgMark: '5',
        frequency: '95%',
        additionalComment: 'Bardzo dobra praca',
      };

      component.form.patchValue(untouched);

      component.applyStudentIdentity(jan);

      Object.entries(untouched).forEach(([control, value]: [string, string]) => {
        expect(component.form.get(control)!.value).withContext(control).toBe(value);
      });
    });

    it('clears an identity field the picked student does not carry', () => {
      component.form.patchValue({ ...jan });

      component.applyStudentIdentity({ studentName: 'Zofia Nowak', name: null, sex: Sex.FEMALE, class: null });

      expect(component.form.get('name')!.value).toBeNull();
      expect(component.form.get('class')!.value).toBeNull();
    });
  });

  describe('the signal the panel reads', () => {
    it('follows the form rather than being rebuilt per change-detection pass', () => {
      const before: StudentIdentity = component.studentIdentity();

      component.form.patchValue({ studentName: 'Jan Kowalski' });
      fixture.detectChanges();

      // A fresh object every pass would leave the panel's signal input
      // permanently dirty — the trap `templateFields` already documents.
      expect(component.studentIdentity()).not.toBe(before);
      expect(component.studentIdentity().studentName).toBe('Jan Kowalski');

      fixture.detectChanges();

      expect(component.studentIdentity()).toBe(component.studentIdentity());
    });
  });
});

/**
 * The remap that keeps the six descriptive-mark selects in the same gender as the form.
 *
 * `markOptions` builds each of those option lists from `mark.value` or `mark.valueFemale` depending on
 * `sex`, so a control holding the other variant matches no option: the select renders blank, `required`
 * still passes because the control does hold a value, and the wrong-gender sentence reaches the PDF.
 * The hook is keyed on `sex` rather than on the picker, which is why the first case here changes the
 * control by hand — a manual change has to behave exactly like a pick.
 */
describe('SemestrReportComponent — the sex-driven mark remap', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;

  /**
   * One entry of each of the six sex-aware lists, in both wordings.
   *
   * The indices are picked so that three of the six — `vocabulary`, `involvement`
   * and `behaviour` — genuinely differ between the variants. The other three
   * carry the same sentence on both sides, because their wording contains no
   * gendered word; those assertions hold by construction, which is itself worth
   * pinning down.
   */
  const maleMarks = {
    pronunciation: pronunciationMarks[1].value,
    vocabulary: vocabularyMarks[0].value,
    prepareToLecture: prepareToLectureMarks[1].value,
    homeworks: homeworksMarks[1].value,
    involvement: involvementMarks[1].value,
    behaviour: behaviourMarks[1].value,
  };

  const femaleMarks = {
    pronunciation: pronunciationMarks[1].valueFemale,
    vocabulary: vocabularyMarks[0].valueFemale,
    prepareToLecture: prepareToLectureMarks[1].valueFemale,
    homeworks: homeworksMarks[1].valueFemale,
    involvement: involvementMarks[1].valueFemale,
    behaviour: behaviourMarks[1].valueFemale,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('rewrites all six marks into the female wording when the sex select is changed by hand', () => {
    component.form.patchValue({ sex: Sex.MALE, ...maleMarks });

    component.form.get('sex')!.setValue(Sex.FEMALE);

    Object.entries(femaleMarks).forEach(([control, value]: [string, string | undefined]) => {
      expect(component.form.get(control)!.value).withContext(control).toBe(value as string);
    });
  });

  it('rewrites them back when the sex flips the other way', () => {
    component.form.patchValue({ sex: Sex.FEMALE, ...femaleMarks });

    component.form.get('sex')!.setValue(Sex.MALE);

    Object.entries(maleMarks).forEach(([control, value]: [string, string]) => {
      expect(component.form.get(control)!.value).withContext(control).toBe(value);
    });
  });

  it('leaves every option-bearing mark matching one of its select`s options', () => {
    // The failure this whole phase exists to prevent: a value from the other
    // variant matches no option, so the select renders blank while `required`
    // still passes.
    component.form.patchValue({ sex: Sex.MALE, ...maleMarks });

    component.form.get('sex')!.setValue(Sex.FEMALE);

    const lists: Record<string, Marks[]> = {
      pronunciation: pronunciationMarks,
      vocabulary: vocabularyMarks,
      prepareToLecture: prepareToLectureMarks,
      homeworks: homeworksMarks,
      involvement: involvementMarks,
      behaviour: behaviourMarks,
    };

    Object.entries(lists).forEach(([control, list]: [string, Marks[]]) => {
      const options: string[] = list.map((mark) => mark.valueFemale as string);

      expect(options).withContext(control).toContain(component.form.get(control)!.value);
    });
  });

  it('leaves `frequency` and `avgMark` alone — their lists carry no female variant', () => {
    component.form.patchValue({ sex: Sex.MALE, ...maleMarks, frequency: frequencyMarks[0].value, avgMark: '5' });

    component.form.get('sex')!.setValue(Sex.FEMALE);

    expect(component.form.get('frequency')!.value).toBe(frequencyMarks[0].value);
    expect(component.form.get('avgMark')!.value).toBe('5');
  });

  it('touches nothing outside the six marks', () => {
    const untouched = {
      studentName: 'Jan Kowalski',
      name: 'Jaś',
      class: 'Klasa 5 szkoły podstawowej',
      course: 'A2',
      realizedMaterial: 'Units 1-8',
      signature: 'Anna Kowalska',
      additionalComment: 'Bardzo dobra praca',
    };

    component.form.patchValue({ sex: Sex.MALE, ...maleMarks, ...untouched });

    component.form.get('sex')!.setValue(Sex.FEMALE);

    Object.entries(untouched).forEach(([control, value]: [string, string]) => {
      expect(component.form.get(control)!.value).withContext(control).toBe(value);
    });
  });

  it('does nothing when the sex changes to a value on the same side of the predicate', () => {
    // `markOptions` reads `=== Sex.MALE`, so anything that is not male is female
    // as far as the option lists are concerned. Clearing the select must not
    // rewrite marks that are already in the right wording.
    component.form.patchValue({ sex: Sex.FEMALE, ...femaleMarks });

    component.form.get('sex')!.setValue(null);

    Object.entries(femaleMarks).forEach(([control, value]: [string, string | undefined]) => {
      expect(component.form.get(control)!.value).withContext(control).toBe(value as string);
    });
  });

  it('runs on a pick, before the picker has finished writing the identity', () => {
    component.form.patchValue({ sex: Sex.MALE, ...maleMarks });

    component.applyStudentIdentity({
      studentName: 'Zofia Nowak',
      name: 'Zosia',
      sex: Sex.FEMALE,
      class: 'Klasa 5 szkoły podstawowej',
    });

    // `class` is written after `sex` in `STUDENT_IDENTITY_FIELDS` order, so this
    // asserts the remap re-entered mid-patch and the outer patch still finished.
    expect(component.form.get('class')!.value).toBe('Klasa 5 szkoły podstawowej');
    Object.entries(femaleMarks).forEach(([control, value]: [string, string | undefined]) => {
      expect(component.form.get(control)!.value).withContext(control).toBe(value as string);
    });
  });

  it('leaves a sentence from no list alone rather than blanking a required select', () => {
    component.form.patchValue({ sex: Sex.MALE, pronunciation: 'X zdanie z poprzedniej wersji listy' });

    component.form.get('sex')!.setValue(Sex.FEMALE);

    expect(component.form.get('pronunciation')!.value).toBe('X zdanie z poprzedniej wersji listy');
  });
});

/**
 * `S-08` replaced the six mark selects, the teachers multi-select and the three recommendation radios with
 * `app-rating`, `app-chips` and `app-choice-cards`. The PDF builder and stored templates read the same
 * control names, so the claim is that a choice made through the new controls leaves exactly the value the
 * old one left: the mark sentence (not its label), the teachers in option order, the radio's string.
 */
describe('SemestrReportComponent — shared report controls keep the form values', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;

  const host = (control: string): HTMLElement =>
    fixture.nativeElement.querySelector(`[formControlName="${control}"]`) as HTMLElement;
  const inputs = (control: string): HTMLInputElement[] => Array.from(host(control).querySelectorAll('input'));

  const sexAwareLists: Record<string, Marks[]> = {
    pronunciation: pronunciationMarks,
    vocabulary: vocabularyMarks,
    prepareToLecture: prepareToLectureMarks,
    homeworks: homeworksMarks,
    involvement: involvementMarks,
    behaviour: behaviourMarks,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('keeps every descriptive list in Five, Four, Three, Two order — the rating buttons are labelled by position', () => {
    Object.entries(sexAwareLists).forEach(([control, list]: [string, Marks[]]) => {
      const order: string[] = list.map((mark: Marks) => mark.viewValue.match(/Mark(Five|Four|Three|Two)ViewValue/)?.[1] ?? '?');
      const orderFemale: string[] = list.map(
        (mark: Marks) => (mark.viewValueFemale ?? '').match(/Mark(Five|Four|Three|Two)ViewValue/)?.[1] ?? '?',
      );

      expect(order).withContext(control).toEqual(['Five', 'Four', 'Three', 'Two']);
      expect(orderFemale).withContext(`${control} (female)`).toEqual(['Five', 'Four', 'Three', 'Two']);
    });
  });

  it('shows the scores 5, 4, 3, 2 on every mark', () => {
    Object.keys(sexAwareLists).forEach((control: string) => {
      const scores: string[] = Array.from(host(control).querySelectorAll('.score')).map(
        (label: Element) => label.textContent!.trim(),
      );

      expect(scores).withContext(control).toEqual(['5', '4', '3', '2']);
    });
  });

  it('writes the sentence of the clicked score in the form`s gender, as the select did', () => {
    component.form.get('sex')!.setValue(Sex.MALE);
    fixture.detectChanges();

    Object.entries(sexAwareLists).forEach(([control, list]: [string, Marks[]]) => {
      inputs(control)[1].click();

      expect(component.form.get(control)!.value).withContext(control).toBe(list[1].value);
    });

    component.form.get('sex')!.setValue(Sex.FEMALE);
    fixture.detectChanges();

    Object.entries(sexAwareLists).forEach(([control, list]: [string, Marks[]]) => {
      expect(component.form.get(control)!.value).withContext(control).toBe(list[1].valueFemale as string);
      expect(inputs(control)[1].checked).withContext(`${control} still on 4`).toBeTrue();

      inputs(control)[3].click();

      expect(component.form.get(control)!.value).withContext(control).toBe(list[3].valueFemale as string);
    });
  });

  it('writes the chosen teachers in list order, whatever order they were clicked in', () => {
    inputs('teachers')[3].click();
    inputs('teachers')[0].click();

    expect(component.form.get('teachers')!.value).toEqual([component.teachers[0], component.teachers[3]]);

    inputs('teachers')[0].click();
    inputs('teachers')[3].click();

    expect(component.form.get('teachers')!.value).toEqual([]);
  });

  it('shows a template`s teachers as chosen chips', () => {
    component.applyTemplateFields({
      ...TEMPLATE_DOMAIN_DEFAULTS,
      teachers: [component.teachers[1], component.teachers[4]],
    });
    fixture.detectChanges();

    const checked: number[] = inputs('teachers')
      .map((input: HTMLInputElement, index: number) => (input.checked ? index : -1))
      .filter((index: number) => index >= 0);

    expect(checked).toEqual([1, 4]);
  });

  it('keeps the recommendation cards disabled until a recommendation is added', () => {
    expect(inputs('examRecommendationOptions').every((input: HTMLInputElement) => input.disabled)).toBeTrue();

    component.form.get('isExamRecommendation')!.setValue(true);
    fixture.detectChanges();

    expect(inputs('examRecommendationOptions').some((input: HTMLInputElement) => input.disabled)).toBeFalse();
  });

  it('writes the radio values and runs the same side effects as the radios did', () => {
    component.form.get('isExamRecommendation')!.setValue(true);
    fixture.detectChanges();

    inputs('examRecommendationOptions')[2].click();
    fixture.detectChanges();

    expect(component.form.get('examRecommendationOptions')!.value).toBe('3');
    expect(component.isChecked).toBeTrue();

    component.form.get('examRecommendationResult')!.setValue('A2 Flyers');
    inputs('examRecommendationOptions')[0].click();
    fixture.detectChanges();

    expect(component.form.get('examRecommendationOptions')!.value).toBe('1');
    expect(component.isChecked).toBeFalse();
    expect(component.form.get('examRecommendationResult')!.value).toBeNull();

    inputs('examRecommendationOptions')[1].click();

    expect(component.form.get('examRecommendationOptions')!.value).toBe('2');
  });

  it('runs no recommendation side effect on a form write', () => {
    component.form.patchValue({ isExamRecommendation: true, examRecommendationOptions: '3' });
    fixture.detectChanges();

    expect(inputs('examRecommendationOptions')[2].checked).toBeTrue();
    expect(component.isChecked).toBeFalse();
  });
});

/**
 * Characterization of the values the remaining old widgets write (`semester-report-redesign`, Phase 1).
 *
 * `S-09` swaps the book radios for choice cards and the report-type radios and the sex select for
 * segments. The PDF-fidelity fixtures write control values directly, so they would stay green if a new
 * widget wrote a different value than the old one — and real PDFs and stored templates would change.
 * These specs choose each option the way a teacher does, through the DOM, and pin the exact value the
 * control ends up holding plus every side effect the old widget ran.
 *
 * They are the contract for the swap: when the markup changes, only the `choose*` helpers below may
 * change, never an asserted value. The recommendation cards and the rating rows were swapped in `S-08`
 * and are pinned by the "shared report controls keep the form values" block above.
 *
 * Two quirks are deliberate and must survive:
 * - The own-materials book radio binds no `value`, and a `mat-radio-button` without one holds `null`
 *   (Material's default), so the control ends at `null` — the radio group's writeback lands after the
 *   handler has set `true`. Not `undefined`, which the comments in the component assume: `toStored`
 *   therefore leaves it alone and a template stores `null`. The PDF does not read this control.
 * - The two other book radios end at the strings `'1'` and `'2'`, written over the `false` their
 *   handlers set.
 */
describe('SemestrReportComponent — old widgets write these exact values', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;

  const host = (control: string): HTMLElement =>
    fixture.nativeElement.querySelector(`[formControlName="${control}"]`) as HTMLElement;
  const value = (control: string): unknown => component.form.get(control)!.value;

  /** The book cards bind a component-local control, not `ownEducationMaterial`. */
  const bookCards = (): HTMLElement => fixture.nativeElement.querySelector('app-choice-cards.book-cards') as HTMLElement;

  /** 0: book from the list, 1: own title and publisher, 2: own training materials. */
  const chooseBook = (index: number): void => {
    (bookCards().querySelectorAll('input[type="radio"]')[index] as HTMLInputElement).click();
    fixture.detectChanges();
  };

  const chooseReportType = (type: ReportType): void => {
    const index: number = type === ReportType.SEMESTER ? 0 : 1;

    (host('reportType').querySelectorAll('input[type="radio"]')[index] as HTMLInputElement).click();
    fixture.detectChanges();
  };

  /** Chooses by position in `sexes`, the list the widget renders. */
  const chooseSex = async (sex: Sex): Promise<void> => {
    (host('sex').querySelectorAll('input[type="radio"]')[sexes.indexOf(sex)] as HTMLInputElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('the book', () => {
    it('starts at `false` with no title field shown', () => {
      expect(value('ownEducationMaterial')).toBeFalse();
      expect(component.isCheckedBook).toBeFalse();
      expect(component.isCheckedOwnTitle).toBeFalse();
    });

    it('writes `\'1\'` for a book from the list, shows its select and clears the own title', () => {
      component.form.patchValue({ ownTitleStudentBook: 'Nasze materiały' });

      chooseBook(0);

      expect(value('ownEducationMaterial')).toBe('1');
      expect(value('ownTitleStudentBook')).toBeNull();
      expect(component.isCheckedBook).toBeTrue();
      expect(component.isCheckedOwnTitle).toBeFalse();
      expect(fixture.nativeElement.querySelector('app-select[formControlName="studentBookTitle"]')).not.toBeNull();
    });

    it('writes `\'2\'` for an own title, shows its input and clears the book from the list', () => {
      chooseBook(0);
      component.form.patchValue({ studentBookTitle: 'Brainy 5' });

      chooseBook(1);

      expect(value('ownEducationMaterial')).toBe('2');
      expect(value('studentBookTitle')).toBeNull();
      expect(component.isCheckedBook).toBeFalse();
      expect(component.isCheckedOwnTitle).toBeTrue();
      expect(fixture.nativeElement.querySelector('app-input-text[formControlName="ownTitleStudentBook"]')).not.toBeNull();
    });

    it('writes `null` for own training materials and clears both titles', () => {
      chooseBook(0);
      component.form.patchValue({ studentBookTitle: 'Brainy 5', ownTitleStudentBook: 'Nasze materiały' });

      chooseBook(2);

      expect(value('ownEducationMaterial')).toBeNull();
      expect(value('studentBookTitle')).toBeNull();
      expect(value('ownTitleStudentBook')).toBeNull();
      expect(component.isCheckedBook).toBeFalse();
      expect(component.isCheckedOwnTitle).toBeFalse();
      expect(fixture.nativeElement.querySelector('app-select[formControlName="studentBookTitle"]')).toBeNull();
      expect(fixture.nativeElement.querySelector('app-input-text[formControlName="ownTitleStudentBook"]')).toBeNull();
    });

    it('stores own training materials as `null` in a template and shows that choice again on apply', () => {
      chooseBook(2);

      const stored: ReportTemplateFields = component.collectTemplateFields();

      expect(stored.ownEducationMaterial).toBeNull();

      chooseBook(0);
      component.applyTemplateFields(stored);
      fixture.detectChanges();

      const checked: boolean[] = Array.from(
        bookCards().querySelectorAll('input[type="radio"]') as NodeListOf<HTMLInputElement>,
      ).map((input: HTMLInputElement) => input.checked);

      expect(checked).toEqual([false, false, true]);
      expect(component.isCheckedBook).toBeFalse();
      expect(component.isCheckedOwnTitle).toBeFalse();
    });
  });

  describe('the book cards (new layout)', () => {
    const checkedCards = (): boolean[] =>
      Array.from(bookCards().querySelectorAll('input[type="radio"]') as NodeListOf<HTMLInputElement>).map(
        (input: HTMLInputElement) => input.checked,
      );

    it('mark the form dirty, as the radio did, so leaving the report still asks', () => {
      expect(component.form.dirty).toBeFalse();

      chooseBook(1);

      expect(component.form.dirty).toBeTrue();
    });

    it('follow a template apply and a programmatic write of the control', () => {
      expect(checkedCards()).toEqual([false, false, false]);

      component.applyTemplateFields({ ...TEMPLATE_DOMAIN_DEFAULTS, ownEducationMaterial: '2', ownTitleStudentBook: 'X' });
      fixture.detectChanges();
      expect(checkedCards()).toEqual([false, true, false]);

      component.applyTemplateFields({ ...TEMPLATE_DOMAIN_DEFAULTS, ownEducationMaterial: true });
      fixture.detectChanges();
      expect(checkedCards()).toEqual([false, false, true]);

      component.form.get('ownEducationMaterial')!.setValue(false);
      fixture.detectChanges();
      expect(checkedCards()).toEqual([false, false, false]);
    });

    it('never add a control to the form', () => {
      expect(Object.keys(component.form.controls)).not.toContain('bookChoice');
    });
  });

  describe('the report type', () => {
    it('starts at the trimester', () => {
      expect(value('reportType')).toBe(ReportType.TRIMESTER);
    });

    it('writes the `ReportType` member of the chosen option', () => {
      chooseReportType(ReportType.SEMESTER);

      expect(value('reportType')).toBe(ReportType.SEMESTER);

      chooseReportType(ReportType.TRIMESTER);

      expect(value('reportType')).toBe(ReportType.TRIMESTER);
    });

    it('offers the Cambridge recommendation only for a semester', () => {
      const checkbox = (): Element | null =>
        fixture.nativeElement.querySelector('mat-checkbox[formControlName="recommendationToCambridgeExam"]');

      expect(checkbox()).toBeNull();

      chooseReportType(ReportType.SEMESTER);

      expect(checkbox()).not.toBeNull();
    });
  });

  describe('the sex', () => {
    it('starts empty', () => {
      expect(value('sex')).toBeNull();
    });

    it('writes the `Sex` member of the chosen option', async () => {
      await chooseSex(Sex.FEMALE);

      expect(value('sex')).toBe(Sex.FEMALE);

      await chooseSex(Sex.MALE);

      expect(value('sex')).toBe(Sex.MALE);
    });

    it('runs the mark remap on a choice, as a programmatic change does', async () => {
      await chooseSex(Sex.MALE);
      component.form.patchValue({ vocabulary: vocabularyMarks[0].value });

      await chooseSex(Sex.FEMALE);

      expect(value('vocabulary')).toBe(vocabularyMarks[0].valueFemale as string);
    });
  });
});

/**
 * The four identity fields sit behind "Edytuj dane ucznia" under the context strip. Open on a blank
 * form; open by themselves when a required one becomes invalid; never closed by typing; closed after a
 * pick that leaves nothing missing.
 */
describe('SemestrReportComponent — the identity toggle', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;

  const toggle = (): HTMLButtonElement => fixture.nativeElement.querySelector('button.identity-toggle');
  const fields = (): HTMLElement => fixture.nativeElement.querySelector('#semester-identity-fields');
  const isOpen = (): boolean => !fields().hidden;

  const JAN: StudentIdentity = {
    studentName: 'Jan Kowalski',
    name: 'Jaś',
    sex: Sex.MALE,
    class: 'Klasa 5 szkoły podstawowej',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SemestrReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('starts open on a blank form, with a button that names the fields it controls', () => {
    expect(isOpen()).toBeTrue();
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(toggle().getAttribute('aria-controls')).toBe(fields().id);
  });

  it('stays open after a pick that fills both required fields', () => {
    component.applyStudentIdentity(JAN);
    fixture.detectChanges();

    expect(isOpen()).toBeTrue();
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
  });

  it('stays open after a pick that leaves a required field missing', () => {
    component.applyStudentIdentity({ ...JAN, sex: null });
    fixture.detectChanges();

    expect(isOpen()).toBeTrue();
  });

  it('does not close while the teacher types the fields in by hand', () => {
    component.form.controls['studentName'].setValue('Jan Kowalski');
    component.form.controls['sex'].setValue(Sex.MALE);
    fixture.detectChanges();

    expect(isOpen()).toBeTrue();
  });

  it('opens by itself when a required field becomes invalid', () => {
    component.applyStudentIdentity(JAN);
    toggle().click();
    fixture.detectChanges();
    expect(isOpen()).toBeFalse();

    component.form.controls['studentName'].setValue('');
    fixture.detectChanges();

    expect(isOpen()).toBeTrue();
  });

  it('opens and closes on the toggle, keeping the fields in the DOM', () => {
    const input: HTMLElement = fields().querySelector('[formControlName="studentName"]')!;

    toggle().click();
    fixture.detectChanges();

    expect(isOpen()).toBeFalse();
    expect(fields().querySelector('[formControlName="studentName"]')).toBe(input);

    toggle().click();
    fixture.detectChanges();

    expect(isOpen()).toBeTrue();
  });
});

describe('SemestrReportComponent — "Generuj PDF" on a phone (S-28)', () => {
  let component: SemestrReportComponent;
  let fixture: ComponentFixture<SemestrReportComponent>;
  let isPhone: WritableSignal<boolean>;

  const offer = (): PdfDownload | null => TestBed.inject(PdfDownloadService).current();

  beforeEach(async () => {
    isPhone = signal(true);
    await TestBed.configureTestingModule({
      imports: [SemestrReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
        { provide: LayoutService, useValue: { isDesktop: signal(false), isPhone } },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pl', {
      semesterForm: { missingForPdf: 'Uzupełnij: {{fields}}' },
      nameAndLastNameStudent: 'Imię i nazwisko ucznia',
    });
    translate.use('pl');

    fixture = TestBed.createComponent(SemestrReportComponent);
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

    semestrFixtures[0].apply(component);

    expect(offer()!.disabled).toBeFalse();
    expect(offer()!.missingMessage).toBe('');

    offer()!.download();

    expect(generate).toHaveBeenCalledOnceWith(component.form);
  });
});
