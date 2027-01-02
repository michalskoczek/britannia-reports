import { signal, WritableSignal } from '@angular/core';
import { Provider } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { FormArray, FormGroup } from '@angular/forms';

import { MATERIAL_ALL, MATERIAL_FIRST_HALF, MATERIAL_OWN_TEXT } from '../helper/report-choices/report-material-choice';
import { YearReportComponent } from './year-report.component';
import { StudentIdentity } from '../model/student.interface';
import { BOOK_CARD_LIST, BOOK_CARD_OWN, BOOK_CARD_TITLE } from '../helper/report-choices/report-book-choice';
import { translateTestingProviders } from '../shared/testing/translate-testing';
import { animationsDisabledTestingProviders } from '../shared/testing/animations-testing';
import { yearFixtures } from '../shared/testing/pdf-fidelity/fixtures/year-report.fixture';
import { yearEdgeFixtures } from '../shared/testing/pdf-fidelity/fixtures/edge/year-report.edge.fixture';
import { captureDownloadFileName, capturePdfDefinition, renderToBlob } from '../shared/testing/pdf-fidelity/render-pdf';
import { semestrReportTestingProviders } from '../shared/testing/semestr-report-testing';
import { TODAY } from '../shared/today';
import { describeTemplatePartition } from '../shared/testing/template-partition';
import {
  YEAR_PER_STUDENT_FIELDS,
  YEAR_STUDENT_IDENTITY_FIELDS,
  YEAR_TEMPLATE_DEFAULTS,
  YEAR_TEMPLATE_DOMAIN,
  YEAR_UNREACHABLE_FIELDS,
} from '../templates/template-domain';
import { YearTemplateFields } from '../model/report-template.interface';
import { By } from '@angular/platform-browser';
import { TemplatePanelComponent } from '../templates/template-panel/template-panel.component';
import { PdfDownloadService } from '../shell/pdf-download.service';
import { PdfPreviewService } from '../shell/pdf-preview.service';
import { LayoutService } from '../shared/services/layout.service';

/**
 * What every spec here needs to render the form. Since S-10 it mounts `app-student-picker`, which
 * reaches Firebase, so the semester form's stubs come along (signed out: the picker loads nothing).
 */
const yearReportProviders = (): Provider[] => [
  ...translateTestingProviders,
  ...animationsDisabledTestingProviders,
  provideNativeDateAdapter(),
  ...semestrReportTestingProviders(),
  // The school years follow today's date; pinned like the PDF capture, inside 2025-2026.
  { provide: TODAY, useValue: () => new Date(2026, 5, 12) },
];

describe('YearReportComponent — PDF fidelity smoke', () => {
  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;
  let originalTimeout: number;

  beforeEach(async () => {
    // Each case embeds the Roboto VFS and the base64 banner, which overruns Jasmine's 5s default.
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: yearReportProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(YearReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  yearFixtures.forEach((reportFixture) => {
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
 * The builder split of `year-pdf-preview` (S-18): `pdfDefinition` is the one builder, `generatePDF`
 * downloads it and the live preview renders it. The preview runs on every form state, so a blank form
 * must build and render; a filled one must give the download exactly the definition it had.
 */
describe('YearReportComponent — pdfDefinition', () => {
  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;
  let originalTimeout: number;

  beforeEach(async () => {
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: yearReportProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(YearReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  it('builds a renderable definition from a blank form', async () => {
    let definition: unknown;

    expect(() => (definition = component.pdfDefinition(component.form))).not.toThrow();
    // The preview renderer hands pdfmake a structuredClone, which throws on functions (a `layout` callback).
    expect(() => structuredClone(definition)).not.toThrow();

    const blob = await renderToBlob(definition);

    expect(await blob.slice(0, 4).text()).toBe('%PDF');
  });

  yearFixtures.forEach((reportFixture) => {
    it(`gives the download the same definition for "${reportFixture.id}"`, () => {
      reportFixture.apply(component);

      const downloaded = capturePdfDefinition(() => component.generatePDF(component.form));

      expect(component.pdfDefinition(component.form)).toEqual(downloaded);
    });
  });
});

/**
 * The year-end report's live preview (S-18): it registers the definition the download uses, the
 * definition follows the form, and destroying the report takes the preview away. The form has no
 * required fields, so "Generuj PDF" is enabled on a blank form and carries no "Uzupełnij: …"
 * description (owner's decision 2026-12-16).
 */
describe('YearReportComponent — the live PDF preview (S-18)', () => {
  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;
  let preview: PdfPreviewService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: yearReportProviders(),
    }).compileComponents();

    preview = TestBed.inject(PdfPreviewService);
    fixture = TestBed.createComponent(YearReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('registers on init, with a definition on a blank form', () => {
    expect(preview.available()).toBeTrue();
    expect(preview.definition()).toEqual(component.pdfDefinition(component.form));
  });

  it('follows the form', () => {
    const blank: unknown = preview.definition();

    yearFixtures[0].apply(component);

    expect(preview.definition()).not.toEqual(blank);
    expect(preview.definition()).toEqual(component.pdfDefinition(component.form));
  });

  it('clears on destroy', () => {
    fixture.destroy();

    expect(preview.available()).toBeFalse();
  });

  it('keeps "Generuj PDF" enabled on a blank form, with no description', () => {
    const download = fixture.nativeElement.querySelector('.generate-btn button') as HTMLButtonElement | null;

    expect(download).not.toBeNull();
    expect(download!.disabled).toBeFalse();
    expect(download!.hasAttribute('aria-describedby')).toBeFalse();
  });
});

/**
 * Risk #1 of `context/foundation/test-plan.md`: a teacher fills a report, clicks download, and no PDF
 * appears because the builder throws on input they could legitimately enter.
 *
 * The assertion has to RENDER, not just capture. `capturePdfDefinition` alone would pass over any
 * failure that happens inside pdfmake's own measurement pass — the document definition builds fine
 * there and only `renderToBlob` reaches the throw.
 */
describe('YearReportComponent — reachable edge states', () => {
  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;
  let originalTimeout: number;

  beforeEach(async () => {
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: yearReportProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(YearReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  yearEdgeFixtures.forEach((reportFixture) => {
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
 * The form model is frozen for the duration of the `report-design-refresh` change (roadmap `S-05b`).
 * See the matching block in `semestr-report.component.spec.ts` for why this exists.
 */
describe('YearReportComponent — form model contract', () => {
  const EXPECTED_CONTROLS = [
    'additionalComment',
    'allMaterialCompleted',
    'certificationPurposeOnThisYear',
    'certificationPurposeOnThisYearDelete',
    'class',
    'comments',
    'course',
    'date',
    'developmentLanguageSkillsArray',
    'eofEvaluation',
    'eofEvaluationDelete',
    'examRecommendationInTable',
    'examRecommendationInTableDelete',
    'frequency',
    'frequencyDelete',
    'halfMaterialCompleted',
    'name',
    'ownEducationMaterial',
    'ownTitleStudentBook',
    'parentDecision',
    'parentDecisionDelete',
    'readinessToContinueOnNextLevel',
    'readinessToContinueOnNextLevelDelete',
    'realizedMaterial',
    'recommendationInNextYear',
    'recommendationInNextYearInTableDelete',
    'sex',
    'signature',
    'studentBookTitle',
    'studentName',
    'teachers',
  ];

  const EXPECTED_ARRAYS = ['comments', 'developmentLanguageSkillsArray'];

  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: yearReportProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(YearReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('exposes exactly the expected control names', () => {
    expect(Object.keys(component.form.controls).sort()).toEqual(EXPECTED_CONTROLS);
  });

  describeTemplatePartition('year', () => component.form, {
    identity: YEAR_STUDENT_IDENTITY_FIELDS,
    perStudent: YEAR_PER_STUDENT_FIELDS,
    unreachable: YEAR_UNREACHABLE_FIELDS,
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

  // The development-path rows are the one nested group this form's template binds by name
  // (`formArrayName` + `[formGroupName]="i"`), so their control names are part of the frozen surface.
  it('builds development-path rows with exactly the expected inner control names', () => {
    component.setClasses(component.classes[6].value);

    const rows = component.form.get('developmentLanguageSkillsArray') as FormArray;

    expect(rows.length).toBeGreaterThan(0);
    expect(Object.keys((rows.at(0) as FormGroup).controls).sort()).toEqual([
      'certificationPurpose',
      'classInSchool',
      'courseLevel',
      'schoolExam',
      'schoolYear',
      'shouldDeleteRow',
    ]);
  });
});

/**
 * Phase 1 of `year-report-redesign` (S-10): the behaviour the new widgets rest on, pinned before the
 * template changes.
 */
describe('YearReportComponent — class selection builds the development path', () => {
  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: yearReportProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(YearReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  /**
   * Through the overlay, as the teacher picks: a `setClasses` call would pass even if the template
   * handed the method the wrong value, which is the bug this pins. `translateTestingProviders` loads
   * no bundle, so an option renders its translate key.
   */
  const chooseClass = async (optionKey: string): Promise<void> => {
    (
      fixture.nativeElement.querySelector('app-select[formControlName="class"] .mat-mdc-select-trigger') as HTMLElement
    ).click();
    await settle();

    const option: HTMLElement | undefined = Array.from(document.querySelectorAll<HTMLElement>('mat-option')).find(
      (entry: HTMLElement) => entry.textContent!.trim() === optionKey
    );

    if (option === undefined) {
      throw new Error(`No option "${optionKey}" in the class select`);
    }

    option.click();
    await settle();
  };

  const pathClasses = (): string[] =>
    (component.form.getRawValue().developmentLanguageSkillsArray as { classInSchool: string }[]).map(
      (row: { classInSchool: string }) => row.classInSchool
    );

  it('builds the rows from the chosen class onward', async () => {
    await chooseClass('grade5PrimarySchool');

    expect(component.form.value.class).toEqual({ label: 'grade5PrimarySchool', value: 'Klasa 5 szkoły podstawowej' });
    expect(pathClasses()).toEqual(component.classesInSchool.slice(3));
    expect(pathClasses()[0]).toBe('Klasa 5 SP');
  });

  it('rebuilds the rows when another class is chosen', async () => {
    await chooseClass('grade5PrimarySchool');
    await chooseClass('grade2SecondarySchool');

    expect(pathClasses()[0]).toBe('Klasa II LIC/TECH');
  });
});

describe('YearReportComponent — student picker wiring', () => {
  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: yearReportProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(YearReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const pick = (identity: Partial<StudentIdentity>): void => {
    component.applyStudentIdentity({ studentName: 'Anna Nowak', name: 'Ania', sex: null, class: null, ...identity });
    fixture.detectChanges();
  };

  const pathClasses = (): string[] =>
    (component.form.getRawValue().developmentLanguageSkillsArray as { classInSchool: string }[]).map(
      (row: { classInSchool: string }) => row.classInSchool
    );

  /** Everything but the two identity fields this form shows, and the path the class builds. */
  const untouchedByPick = (): Record<string, unknown> => {
    const value: Record<string, unknown> = { ...component.form.getRawValue() };

    delete value['studentName'];
    delete value['class'];
    delete value['developmentLanguageSkillsArray'];

    return value;
  };

  it('hands the picker the name and the class string, and never name or sex', () => {
    component.form.patchValue({
      studentName: 'Jan Kowalski',
      name: 'Janek',
      sex: 'male',
      class: component.classes[3],
    });

    expect(component.studentIdentity()).toEqual({
      studentName: 'Jan Kowalski',
      name: null,
      sex: null,
      class: 'Klasa 5 szkoły podstawowej',
    });
  });

  it('hands over an empty identity for a blank form', () => {
    expect(component.studentIdentity()).toEqual({ studentName: '', name: null, sex: null, class: null });
  });

  it('fills the name and the class and leaves name, sex and every other control untouched', () => {
    component.form.patchValue({ date: new Date(2026, 5, 15), course: 'General English', signature: 'Podpis' });
    const before: Record<string, unknown> = untouchedByPick();

    pick({ class: 'Klasa 5 szkoły podstawowej', sex: 'female' as StudentIdentity['sex'], name: 'Ania' });

    expect(component.form.value.studentName).toBe('Anna Nowak');
    expect(component.form.value.class).toBe(component.classes[3]);
    expect(component.form.value.name).toBeNull();
    expect(component.form.value.sex).toBeNull();
    expect(untouchedByPick()).toEqual(before);
  });

  it('builds the path from the picked class', () => {
    pick({ class: 'Klasa 5 szkoły podstawowej' });

    expect(pathClasses()).toEqual(component.classesInSchool.slice(3));
  });

  it('keeps the path rows a teacher filled when the pick keeps the class', () => {
    pick({ class: 'Klasa 5 szkoły podstawowej' });
    (component.developmentLanguageSkillsArray.at(0) as FormGroup).controls['courseLevel'].setValue('B1');

    pick({ studentName: 'Ewa Lis', class: 'Klasa 5 szkoły podstawowej' });

    expect(component.form.value.studentName).toBe('Ewa Lis');
    expect((component.developmentLanguageSkillsArray.at(0) as FormGroup).controls['courseLevel'].value).toBe('B1');
  });

  it('rebuilds the path when the pick brings another class', () => {
    pick({ class: 'Klasa 5 szkoły podstawowej' });

    pick({ class: 'Klasa 2 szkoły średniej' });

    expect(pathClasses()[0]).toBe('Klasa II LIC/TECH');
    expect(pathClasses().length).toBe(component.classesInSchool.length - 8);
  });

  it('clears the class and the path when the picked student has no class', () => {
    pick({ class: 'Klasa 5 szkoły podstawowej' });

    pick({ class: null });

    expect(component.form.value.class).toBeNull();
    expect(component.developmentLanguageSkillsArray.length).toBe(0);
  });

  it('clears the class and the path for a class string this form does not know', () => {
    pick({ class: 'Klasa 5 szkoły podstawowej' });

    pick({ class: 'Klasa 9 szkoły podstawowej' });

    expect(component.form.value.class).toBeNull();
    expect(component.developmentLanguageSkillsArray.length).toBe(0);
  });
});

/**
 * The book cards replace the radio group in Phase 2. They must leave the form exactly as the radios
 * did, so the radios' writes are recorded here first and the cards are held to them.
 */
describe('YearReportComponent — book cards write what the radios wrote', () => {
  const BOOK_CONTROLS = ['ownEducationMaterial', 'studentBookTitle', 'ownTitleStudentBook'];

  const create = async (): Promise<ComponentFixture<YearReportComponent>> => {
    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: yearReportProviders(),
    }).compileComponents();

    const created: ComponentFixture<YearReportComponent> = TestBed.createComponent(YearReportComponent);
    created.detectChanges();

    return created;
  };

  const bookState = (component: YearReportComponent): Record<string, unknown> => {
    const value: Record<string, unknown> = component.form.getRawValue();

    return {
      ...Object.fromEntries(BOOK_CONTROLS.map((name: string) => [name, value[name] ?? null])),
      isCheckedBook: component.isCheckedBook,
      isCheckedOwnTitle: component.isCheckedOwnTitle,
    };
  };

  /** Fills both titles first, so the handlers' clearing writes are part of what is compared. */
  const fillTitles = (component: YearReportComponent): void => {
    component.form.patchValue({ studentBookTitle: 'Book', ownTitleStudentBook: 'Own title' });
  };

  /**
   * What each radio of the old group left, recorded in Phase 1 by clicking the radios (radio 0:
   * book from the list, 1: own title and publisher, 2: own training materials). The radios are gone
   * since Phase 2; the cards are held to the recording.
   */
  const recorded: { card: string; byRadio: Record<string, unknown> }[] = [
    {
      card: BOOK_CARD_LIST,
      byRadio: {
        ownEducationMaterial: '1',
        studentBookTitle: 'Book',
        ownTitleStudentBook: null,
        isCheckedBook: true,
        isCheckedOwnTitle: false,
      },
    },
    {
      card: BOOK_CARD_TITLE,
      byRadio: {
        ownEducationMaterial: '2',
        studentBookTitle: null,
        ownTitleStudentBook: 'Own title',
        isCheckedBook: false,
        isCheckedOwnTitle: true,
      },
    },
    {
      card: BOOK_CARD_OWN,
      byRadio: {
        ownEducationMaterial: null,
        studentBookTitle: null,
        ownTitleStudentBook: null,
        isCheckedBook: false,
        isCheckedOwnTitle: false,
      },
    },
  ];

  recorded.forEach(({ card, byRadio }) => {
    it(`leaves the form as the old radio did for the "${card}" card`, async () => {
      const cardFixture: ComponentFixture<YearReportComponent> = await create();
      fillTitles(cardFixture.componentInstance);
      cardFixture.componentInstance['onBookChoice'](card);

      expect(bookState(cardFixture.componentInstance)).toEqual(byRadio);
      expect(cardFixture.componentInstance.form.controls['ownEducationMaterial'].value).toBe(
        byRadio['ownEducationMaterial']
      );
      expect(cardFixture.componentInstance.form.controls['ownEducationMaterial'].dirty).toBeTrue();
      expect(cardFixture.componentInstance['bookChoice'].value).toBe(card);
    });
  });

  it('writes through the rendered cards, not only through the handler', async () => {
    const fixture: ComponentFixture<YearReportComponent> = await create();
    const inputs: HTMLInputElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('app-choice-cards.book-cards input')
    );

    inputs[1].click();
    fixture.detectChanges();

    expect(fixture.componentInstance.form.controls['ownEducationMaterial'].value).toBe('2');
    expect(fixture.componentInstance.isCheckedOwnTitle).toBeTrue();
  });

  it('shows no card on an untouched form', async () => {
    const fixture: ComponentFixture<YearReportComponent> = await create();

    expect(fixture.componentInstance['bookChoice'].value).toBeNull();
  });
});

describe('YearReportComponent — material cards', () => {
  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: yearReportProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(YearReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const flags = (): { all: boolean; half: boolean } => ({
    all: component.form.value.allMaterialCompleted,
    half: component.form.value.halfMaterialCompleted,
  });

  const choose = (choice: string): void => {
    component['materialChoice'].setValue(choice);
  };

  it('writes first half as allMaterialCompleted only', () => {
    choose(MATERIAL_FIRST_HALF);

    expect(flags()).toEqual({ all: true, half: false });
  });

  it('writes all material as halfMaterialCompleted only', () => {
    choose(MATERIAL_FIRST_HALF);
    choose(MATERIAL_ALL);

    expect(flags()).toEqual({ all: false, half: true });
  });

  it('writes own text as both false, so the PDF prints the textarea', () => {
    choose(MATERIAL_ALL);
    choose(MATERIAL_OWN_TEXT);

    expect(flags()).toEqual({ all: false, half: false });
  });

  it('marks the two controls dirty, so the unsaved-report prompt sees the choice', () => {
    choose(MATERIAL_ALL);

    expect(component.form.dirty).toBeTrue();
  });

  it('shows own text on an untouched form', () => {
    expect(component['materialChoice'].value).toBe(MATERIAL_OWN_TEXT);
  });

  it('reads back from the controls, both ticked showing first half', () => {
    component.form.patchValue({ allMaterialCompleted: false, halfMaterialCompleted: true });
    expect(component['materialChoice'].value).toBe(MATERIAL_ALL);

    component.form.patchValue({ allMaterialCompleted: true, halfMaterialCompleted: true });
    expect(component['materialChoice'].value).toBe(MATERIAL_FIRST_HALF);

    component.form.patchValue({ allMaterialCompleted: false, halfMaterialCompleted: false });
    expect(component['materialChoice'].value).toBe(MATERIAL_OWN_TEXT);
  });
});

describe('YearReportComponent — new layout', () => {
  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: yearReportProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(YearReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const query = <T extends HTMLElement>(selector: string): T => fixture.nativeElement.querySelector(selector) as T;
  const queryAll = <T extends HTMLElement>(selector: string): T[] =>
    Array.from(fixture.nativeElement.querySelectorAll(selector)) as T[];

  /** `translateTestingProviders` loads no bundle, so translate keys come back as they are. */
  const summaries = (): string[] =>
    queryAll<HTMLElement>('app-report-section .summary').map((element: HTMLElement) => element.textContent!.trim());

  const collapseAll = (): void => {
    queryAll<HTMLButtonElement>('app-report-section .toggle').forEach((button: HTMLButtonElement) => button.click());
    fixture.detectChanges();
  };

  describe('identity fields', () => {
    const identityHidden = (): boolean => query<HTMLElement>('#year-identity-fields').hasAttribute('hidden');

    it('shows the name field on a blank form, so it can be typed into at once', () => {
      expect(identityHidden()).toBeFalse();
    });

    it('keeps them open after a pick that fills the name, and the toggle closes them', () => {
      component.applyStudentIdentity({ studentName: 'Anna Nowak', name: null, sex: null, class: null });
      fixture.detectChanges();

      expect(identityHidden()).toBeFalse();

      query<HTMLButtonElement>('.identity-toggle').click();
      fixture.detectChanges();

      expect(identityHidden()).toBeTrue();
    });

    it('stays open after a pick without a name', () => {
      component.applyStudentIdentity({ studentName: '', name: null, sex: null, class: null });
      fixture.detectChanges();

      expect(identityHidden()).toBeFalse();
    });
  });

  describe('"Pomiń w raporcie" toggles', () => {
    it('renders one toggle per grade line, writing its *Delete control unchanged', () => {
      const toggles: HTMLButtonElement[] = queryAll<HTMLButtonElement>('.grade-row mat-slide-toggle button');

      expect(toggles.length).toBe(7);

      toggles[0].click();
      fixture.detectChanges();

      expect(component.form.value.eofEvaluationDelete).toBeTrue();
      expect(component.form.value.frequencyDelete).toBeFalse();

      toggles[0].click();
      fixture.detectChanges();

      expect(component.form.value.eofEvaluationDelete).toBeFalse();
    });

    it('renders one path row per year and writes shouldDeleteRow from its toggle', () => {
      component.setClasses('Klasa 5 szkoły podstawowej');
      fixture.detectChanges();

      const rows: HTMLElement[] = queryAll<HTMLElement>('.path-card');
      expect(rows.length).toBe(component.developmentLanguageSkillsArray.length);
      expect(rows[0].querySelector('.path-class')!.textContent!.trim()).toBe('Klasa 5 SP');

      (rows[1].querySelector('mat-slide-toggle button') as HTMLButtonElement).click();
      fixture.detectChanges();

      const path = component.form.getRawValue().developmentLanguageSkillsArray as { shouldDeleteRow: boolean }[];
      expect(path.map((row: { shouldDeleteRow: boolean }) => row.shouldDeleteRow).slice(0, 3)).toEqual([
        false,
        true,
        false,
      ]);
    });

    it('rebinds the path rows to the new groups when the class changes', () => {
      component.setClasses('Klasa 5 szkoły podstawowej');
      fixture.detectChanges();
      component.setClasses('Klasa 2 szkoły średniej');
      fixture.detectChanges();

      const rows: HTMLElement[] = queryAll<HTMLElement>('.path-card');
      expect(rows.length).toBe(component.developmentLanguageSkillsArray.length);
      expect(rows[0].querySelector('.path-class')!.textContent!.trim()).toBe('Klasa II LIC/TECH');

      (rows[0].querySelector('mat-slide-toggle button') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(component.developmentLanguageSkillsArray.at(0).value.shouldDeleteRow).toBeTrue();
    });
  });

  it('keeps the exam-path explanation closed until it is opened', () => {
    const body = (): HTMLElement => query<HTMLElement>('#year-exam-paths');

    expect(body().hasAttribute('hidden')).toBeTrue();

    query<HTMLButtonElement>('.info-toggle').click();
    fixture.detectChanges();

    expect(body().hasAttribute('hidden')).toBeFalse();
    expect(query<HTMLButtonElement>('.info-toggle').getAttribute('aria-expanded')).toBe('true');
  });

  it('names each grade field and switch after its line, the label shown as text', () => {
    const row: HTMLElement = queryAll<HTMLElement>('.grade-row')[0];

    expect(row.querySelector('.grade-label')!.textContent!.trim()).toBe('endOfYearEvaluation');
    expect(row.querySelector('mat-select')!.getAttribute('aria-label')).toBe('endOfYearEvaluation');
    expect(row.querySelector('mat-label')).toBeNull();
  });

  it('shows the own-text field only for the own-text material option', () => {
    expect(query('app-textarea[formControlName="realizedMaterial"]')).not.toBeNull();

    component['materialChoice'].setValue(MATERIAL_ALL);
    fixture.detectChanges();

    expect(query('app-textarea[formControlName="realizedMaterial"]')).toBeNull();
  });

  describe('section summaries', () => {
    it('says what a blank form holds', () => {
      collapseAll();

      // Basic information says the prefilled date; grades and signature have nothing to say yet.
      expect(summaries()).toEqual(['12.06.2026', 'yearForm.summary.noClass', 'yearForm.summary.noComment']);
    });

    it('sums up each filled section in short', () => {
      component.form.patchValue({
        date: new Date(2026, 5, 20),
        course: 'Kurs A',
        allMaterialCompleted: true,
        eofEvaluation: 'Dobry',
        frequency: '95',
        additionalComment: 'Brawo',
        signature: 'Jan Kowalski',
      });
      component.setClasses('Klasa 5 szkoły podstawowej');
      component.form.controls['class'].setValue(component.classes.find((item) => item.value === 'Klasa 5 szkoły podstawowej'));
      component.developmentLanguageSkillsArray.at(0).patchValue({ shouldDeleteRow: true });
      fixture.detectChanges();
      collapseAll();

      expect(summaries()).toEqual([
        '20.06.2026 · Kurs A · firstHalfOfMaterial',
        'good · yearForm.summary.frequency',
        'yearForm.summary.pathYears',
        'yearForm.summary.commentAdded',
        'Jan Kowalski',
      ]);
      expect(component['pathYearsInReport']()).toBe(component.developmentLanguageSkillsArray.length - 1);
    });
  });
});

describe('YearReportComponent — school years follow today', () => {
  const openForm = async (today: Date): Promise<YearReportComponent> => {
    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: [...yearReportProviders(), { provide: TODAY, useValue: () => today }],
    }).compileComponents();

    const fixture: ComponentFixture<YearReportComponent> = TestBed.createComponent(YearReportComponent);
    fixture.detectChanges();

    return fixture.componentInstance;
  };

  const firstPathYears = async (today: Date): Promise<string[]> => {
    const component: YearReportComponent = await openForm(today);
    component.setClasses('Klasa 5 szkoły podstawowej');

    return (component.form.getRawValue().developmentLanguageSkillsArray as { schoolYear: string }[])
      .slice(0, 2)
      .map((row: { schoolYear: string }) => row.schoolYear);
  };

  it('starts the path with the school year the report is written in', async () => {
    expect(await firstPathYears(new Date(2026, 11, 9))).toEqual(['2026-2027', '2027-2028']);
  });

  it('keeps a June report in the school year that began the September before', async () => {
    expect(await firstPathYears(new Date(2027, 5, 20))).toEqual(['2026-2027', '2027-2028']);
  });

  const downloadedFileName = async (today: Date): Promise<string | null> => {
    const component: YearReportComponent = await openForm(today);
    yearFixtures[0].apply(component);
    component.form.patchValue({ studentName: 'Anna Nowak' });

    return captureDownloadFileName(() => component.generatePDF(component.form));
  };

  it('names the file after the first path year', async () => {
    expect(await downloadedFileName(new Date(2026, 11, 9))).toBe('Anna-Nowak_year_report_2026-27');
  });

  it('names a June report after the school year that began the September before', async () => {
    expect(await downloadedFileName(new Date(2026, 5, 12))).toBe('Anna-Nowak_year_report_2025-26');
  });

  it('still downloads a report with no student name', async () => {
    const component: YearReportComponent = await openForm(new Date(2026, 11, 9));
    yearFixtures[0].apply(component);
    component.form.patchValue({ studentName: null });

    expect(captureDownloadFileName(() => component.generatePDF(component.form))).toBe('_year_report_2026-27');
  });
});

describe('YearReportComponent — template panel wiring', () => {
  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;

  const fields = (overrides: Partial<YearTemplateFields> = {}): YearTemplateFields => ({
    ...YEAR_TEMPLATE_DEFAULTS,
    ...overrides,
  });

  /** Every control a year-end template does not own, as `getRawValue` reads it. */
  const outsideTemplate = (): Record<string, unknown> => {
    const value: Record<string, unknown> = { ...component.form.getRawValue() };

    YEAR_TEMPLATE_DOMAIN.forEach((field: string) => delete value[field]);

    return value;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: yearReportProviders(),
    }).compileComponents();

    fixture = TestBed.createComponent(YearReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('mounts the year-end template panel beside the picker', () => {
    const panel = fixture.debugElement.query(By.directive(TemplatePanelComponent));

    expect(panel).not.toBeNull();
    expect((panel.componentInstance as TemplatePanelComponent<'year'>).kind()).toBe('year');
  });

  it('hands the panel the template fields the form holds, kept current', () => {
    expect(component.templateFields()).toEqual(fields());

    component.form.patchValue({ course: 'B1', signature: 'Anna', studentName: 'Jan Kowalski' });

    expect(component.templateFields()).toEqual(fields({ course: 'B1', signature: 'Anna' }));
  });

  it('writes the ten template fields and nothing else', () => {
    component.form.patchValue({ studentName: 'Jan Kowalski', eofEvaluation: 'bardzo dobra', frequency: '95%' });
    component.setClasses('Klasa 5 szkoły podstawowej');
    component.developmentLanguageSkillsArray.at(0).patchValue({ courseLevel: 'A2' });
    component.form.patchValue({ additionalComment: 'Brawo' });

    const before: Record<string, unknown> = outsideTemplate();
    const payload: YearTemplateFields = fields({
      date: '2026-06-12',
      course: 'A2',
      teachers: ['Anna'],
      ownEducationMaterial: '1',
      studentBookTitle: 'Brainy 5',
      realizedMaterial: null,
      allMaterialCompleted: false,
      halfMaterialCompleted: true,
      signature: 'Anna Nowak',
    });

    component.applyTemplateFields(payload);

    expect(outsideTemplate()).toEqual(before);
    expect(component.collectTemplateFields()).toEqual(payload);
  });

  it('shows the book select and the matching cards after an apply', () => {
    component.applyTemplateFields(fields({ ownEducationMaterial: '1', studentBookTitle: 'Brainy 5', halfMaterialCompleted: true }));
    fixture.detectChanges();

    expect(component.isCheckedBook).toBeTrue();
    expect(component.isCheckedOwnTitle).toBeFalse();
    expect(fixture.nativeElement.querySelector('app-select[formControlName="studentBookTitle"]')).not.toBeNull();
    expect(component['bookChoice'].value).toBe(BOOK_CARD_LIST);
    expect(component['materialChoice'].value).toBe(MATERIAL_ALL);
  });

  it('shows the own-title input for a template that carries one', () => {
    component.applyTemplateFields(fields({ ownEducationMaterial: '2', ownTitleStudentBook: 'Nasze materiały' }));
    fixture.detectChanges();

    expect(component.isCheckedOwnTitle).toBeTrue();
    expect(fixture.nativeElement.querySelector('app-input-text[formControlName="ownTitleStudentBook"]')).not.toBeNull();
  });

  it('hides both title fields again for an own-materials template', () => {
    component.applyTemplateFields(fields({ ownEducationMaterial: '1', studentBookTitle: 'Brainy 5' }));
    component.applyTemplateFields(fields({ ownEducationMaterial: null as unknown as boolean }));

    expect(component.isCheckedBook).toBeFalse();
    expect(component.isCheckedOwnTitle).toBeFalse();
    expect(component.form.controls['studentBookTitle'].value).toBeNull();
    expect(component['bookChoice'].value).toBe(BOOK_CARD_OWN);
  });

  it('never leaves a book title behind a hidden field', () => {
    component.applyTemplateFields(fields({ ownEducationMaterial: false, studentBookTitle: 'Brainy 5' }));

    expect(component.isCheckedBook).toBeTrue();
  });

  it('stores the book choice verbatim, as the PDF reads it', () => {
    component['onBookChoice'](BOOK_CARD_OWN);

    expect(component.collectTemplateFields().ownEducationMaterial).toBeNull();
  });

  it('does not count an applied template as typing', () => {
    component.applyTemplateFields(fields({ course: 'A2' }));

    expect(component.form.dirty).toBeFalse();
  });

  it('round-trips the date into the PDF`s reading of it', () => {
    component.applyTemplateFields(fields({ date: '2026-06-12' }));

    expect(new Date(component.form.controls['date'].value).toLocaleDateString('pl-PL')).toBe('12.06.2026');
    expect(component.collectTemplateFields().date).toBe('2026-06-12');
  });
});

describe('YearReportComponent — "Generuj PDF" on a phone (S-28)', () => {
  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;
  let isPhone: WritableSignal<boolean>;

  beforeEach(async () => {
    isPhone = signal(true);
    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: [
        ...yearReportProviders(),
        { provide: LayoutService, useValue: { isDesktop: signal(false), isPhone } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(YearReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('hands over a download that is never disabled, and draws no button of its own', () => {
    const generate = spyOn(component, 'generatePDF');
    const offer = TestBed.inject(PdfDownloadService).current()!;

    expect(offer.disabled).toBeFalse();
    expect(offer.missingMessage).toBe('');
    expect(fixture.nativeElement.querySelector('.generate-btn')).toBeNull();

    offer.download();

    expect(generate).toHaveBeenCalledOnceWith(component.form);
  });

  it('draws its own button again from 640 px', () => {
    isPhone.set(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.generate-btn button')).not.toBeNull();
  });

  it('takes the download back on destroy', () => {
    fixture.destroy();

    expect(TestBed.inject(PdfDownloadService).current()).toBeNull();
  });
});
