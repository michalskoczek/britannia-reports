import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { FormArray, FormGroup } from '@angular/forms';

import { MATERIAL_ALL, MATERIAL_FIRST_HALF, MATERIAL_OWN_TEXT, YearReportComponent } from './year-report.component';
import { StudentIdentity } from '../model/student.interface';
import { BOOK_CARD_LIST, BOOK_CARD_OWN, BOOK_CARD_TITLE } from '../shared/report-book-choice';
import { translateTestingProviders } from '../shared/testing/translate-testing';
import { yearFixtures } from '../shared/testing/pdf-fidelity/fixtures/year-report.fixture';
import { yearEdgeFixtures } from '../shared/testing/pdf-fidelity/fixtures/edge/year-report.edge.fixture';
import { capturePdfDefinition, renderToBlob } from '../shared/testing/pdf-fidelity/render-pdf';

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
      providers: [...translateTestingProviders, { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideNativeDateAdapter()],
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
      providers: [...translateTestingProviders, { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideNativeDateAdapter()],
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
      providers: [...translateTestingProviders, { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideNativeDateAdapter()],
    }).compileComponents();

    fixture = TestBed.createComponent(YearReportComponent);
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
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
      ],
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
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
      ],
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
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
      ],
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

  /** 0: book from the list, 1: own title and publisher, 2: own training materials. */
  const clickRadio = (fixture: ComponentFixture<YearReportComponent>, index: number): void => {
    (fixture.nativeElement.querySelectorAll('mat-radio-button input[type="radio"]')[index] as HTMLInputElement).click();
    fixture.detectChanges();
  };

  [
    { index: 0, card: BOOK_CARD_LIST, material: '1' },
    { index: 1, card: BOOK_CARD_TITLE, material: '2' },
    { index: 2, card: BOOK_CARD_OWN, material: null },
  ].forEach(({ index, card, material }) => {
    it(`leaves the form as radio ${index} did for the "${card}" card`, async () => {
      const radioFixture: ComponentFixture<YearReportComponent> = await create();
      fillTitles(radioFixture.componentInstance);
      clickRadio(radioFixture, index);
      const byRadio: Record<string, unknown> = bookState(radioFixture.componentInstance);

      TestBed.resetTestingModule();

      const cardFixture: ComponentFixture<YearReportComponent> = await create();
      fillTitles(cardFixture.componentInstance);
      cardFixture.componentInstance['onBookChoice'](card);

      expect(bookState(cardFixture.componentInstance)).toEqual(byRadio);
      expect(cardFixture.componentInstance.form.controls['ownEducationMaterial'].value).toBe(material);
      expect(cardFixture.componentInstance.form.controls['ownEducationMaterial'].dirty).toBeTrue();
      expect(cardFixture.componentInstance['bookChoice'].value).toBe(card);
    });
  });

  it('shows no card on an untouched form', async () => {
    const fixture: ComponentFixture<YearReportComponent> = await create();

    expect(fixture.componentInstance['bookChoice'].value).toBeNull();
  });
});

describe('YearReportComponent — material segment', () => {
  let component: YearReportComponent;
  let fixture: ComponentFixture<YearReportComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [YearReportComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
      ],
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
