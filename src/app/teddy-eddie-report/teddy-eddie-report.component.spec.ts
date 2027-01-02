import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';

import { TeddyEddieReportComponent } from './teddy-eddie-report.component';
import { translateTestingProviders } from '../shared/testing/translate-testing';
import { animationsDisabledTestingProviders } from '../shared/testing/animations-testing';
import { semestrReportTestingProviders } from '../shared/testing/semestr-report-testing';
import { teddyEddieFixtures } from '../shared/testing/pdf-fidelity/fixtures/teddy-eddie-report.fixture';
import { teddyEddieEdgeFixtures } from '../shared/testing/pdf-fidelity/fixtures/edge/teddy-eddie-report.edge.fixture';
import {
  captureDownloadFileName,
  capturePdfDefinition,
  renderToBlob,
} from '../shared/testing/pdf-fidelity/render-pdf';
import { TODAY } from '../shared/today';
import { Sex } from '../shared/enum/sex.enum';
import { describeTemplatePartition } from '../shared/testing/template-partition';
import {
  TEDDY_EDDIE_PER_STUDENT_FIELDS,
  TEDDY_EDDIE_STUDENT_IDENTITY_FIELDS,
  TEDDY_EDDIE_UNREACHABLE_FIELDS,
} from '../templates/template-domain';
import { FormArray } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { TemplatePanelComponent } from '../templates/template-panel/template-panel.component';
import { PdfDownloadService } from '../shell/pdf-download.service';
import { PdfPreviewService } from '../shell/pdf-preview.service';
import { LayoutService } from '../shared/services/layout.service';

/** Inside 2025-2026, like the PDF-fidelity capture, so the recorded fixtures keep their years. */
const RECORDED_TODAY = new Date(2026, 5, 12);

const providers = (today: Date) => [
  ...translateTestingProviders,
  ...animationsDisabledTestingProviders,
  provideNativeDateAdapter(),
  // The student picker's roster, auth and dialog, as in the semester and year specs.
  ...semestrReportTestingProviders(),
  { provide: TODAY, useValue: () => today },
];

describe('TeddyEddieReportComponent — PDF fidelity smoke', () => {
  let component: TeddyEddieReportComponent;
  let fixture: ComponentFixture<TeddyEddieReportComponent>;
  let originalTimeout: number;

  beforeEach(async () => {
    // Each case embeds the Roboto VFS and the base64 banner, which overruns Jasmine's 5s default.
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [TeddyEddieReportComponent],
      providers: providers(RECORDED_TODAY),
    }).compileComponents();

    fixture = TestBed.createComponent(TeddyEddieReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  teddyEddieFixtures.forEach((reportFixture) => {
    it(`produces a renderable PDF for "${reportFixture.id}"`, async () => {
      reportFixture.apply(component);

      // `downloadPDF` is what the template's button calls (teddy-eddie-report.component.html:206).
      const definition = capturePdfDefinition(() => component.downloadPDF());

      expect(definition).toBeTruthy();

      const blob = await renderToBlob(definition);

      expect(blob.size).toBeGreaterThan(0);
      expect(blob.type).toBe('application/pdf');
      expect(await blob.slice(0, 4).text()).toBe('%PDF');
    });
  });
});

/**
 * The builder split of `teddy-eddie-pdf-preview` (S-19): `pdfDefinition` is the one builder, `generatePDF`
 * downloads it and the live preview renders it. The preview runs on every form state, so a blank form
 * must build and render; a filled one must give the download exactly the definition it had.
 */
describe('TeddyEddieReportComponent — pdfDefinition', () => {
  let component: TeddyEddieReportComponent;
  let fixture: ComponentFixture<TeddyEddieReportComponent>;
  let originalTimeout: number;

  beforeEach(async () => {
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [TeddyEddieReportComponent],
      providers: providers(RECORDED_TODAY),
    }).compileComponents();

    fixture = TestBed.createComponent(TeddyEddieReportComponent);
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

  teddyEddieFixtures.forEach((reportFixture) => {
    it(`gives the download the same definition for "${reportFixture.id}"`, () => {
      reportFixture.apply(component);

      const downloaded = capturePdfDefinition(() => component.generatePDF(component.form));

      expect(component.pdfDefinition(component.form)).toEqual(downloaded);
    });
  });
});

/**
 * The Teddy Eddie report's live preview (S-19): it registers the definition the download uses, the
 * definition follows the form, and destroying the report takes the preview away. The form has no
 * required fields, so "Generuj PDF" is enabled on a blank form, carries no "Uzupełnij: …" description
 * and reads like the other reports' button (owner's decision 2026-12-16).
 */
describe('TeddyEddieReportComponent — the live PDF preview (S-19)', () => {
  let component: TeddyEddieReportComponent;
  let fixture: ComponentFixture<TeddyEddieReportComponent>;
  let preview: PdfPreviewService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeddyEddieReportComponent],
      providers: providers(RECORDED_TODAY),
    }).compileComponents();

    preview = TestBed.inject(PdfPreviewService);
    fixture = TestBed.createComponent(TeddyEddieReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('registers on init, with a definition on a blank form', () => {
    expect(preview.available()).toBeTrue();
    expect(preview.definition()).toEqual(component.pdfDefinition(component.form));
  });

  it('follows the form', () => {
    const blank: unknown = preview.definition();

    teddyEddieFixtures[0].apply(component);

    expect(preview.definition()).not.toEqual(blank);
    expect(preview.definition()).toEqual(component.pdfDefinition(component.form));
  });

  it('clears on destroy', () => {
    fixture.destroy();

    expect(preview.available()).toBeFalse();
  });

  it('keeps "Generuj PDF" enabled on a blank form, translated, with no description', () => {
    const download = fixture.nativeElement.querySelector('.generate-btn button') as HTMLButtonElement | null;

    expect(download).not.toBeNull();
    expect(download!.disabled).toBeFalse();
    expect(download!.hasAttribute('aria-describedby')).toBeFalse();
    // The testing TranslateService has no loader, so the pipe echoes the key the button names.
    expect(download!.textContent).toContain('downloadPDF');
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
 * This is the one report where an untouched form is a legitimate case: it declares no validators and
 * its download control carries no gate. See `teddy-eddie-report.edge.fixture.ts` for why the other
 * two non-year-end reports start from their validator floor instead.
 */
describe('TeddyEddieReportComponent — reachable edge states', () => {
  let component: TeddyEddieReportComponent;
  let fixture: ComponentFixture<TeddyEddieReportComponent>;
  let originalTimeout: number;

  beforeEach(async () => {
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      imports: [TeddyEddieReportComponent],
      providers: providers(RECORDED_TODAY),
    }).compileComponents();

    fixture = TestBed.createComponent(TeddyEddieReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  teddyEddieEdgeFixtures.forEach((reportFixture) => {
    it(`produces a renderable PDF for "${reportFixture.id}"`, async () => {
      reportFixture.apply(component);

      const definition = capturePdfDefinition(() => component.downloadPDF());

      expect(definition).toBeTruthy();

      const blob = await renderToBlob(definition);

      expect(blob.size).toBeGreaterThan(0);
      expect(blob.type).toBe('application/pdf');
      expect(await blob.slice(0, 4).text()).toBe('%PDF');
    });
  });
});

describe('TeddyEddieReportComponent — school years follow today', () => {
  const openForm = async (today: Date): Promise<TeddyEddieReportComponent> => {
    await TestBed.configureTestingModule({
      imports: [TeddyEddieReportComponent],
      providers: providers(today),
    }).compileComponents();

    const fixture: ComponentFixture<TeddyEddieReportComponent> = TestBed.createComponent(TeddyEddieReportComponent);
    fixture.detectChanges();

    return fixture.componentInstance;
  };

  const pathYears = async (today: Date, age: string): Promise<{ immersion: string[]; cambridge: string[] }> => {
    const component: TeddyEddieReportComponent = await openForm(today);
    component.setTableTE(age);
    const value = component.form.getRawValue();

    return {
      immersion: (value.teddyEddieArray as { schoolYear: string }[]).map((row) => row.schoolYear),
      cambridge: (value.developmentLanguageSkillsArray as { schoolYear: string }[]).map((row) => row.schoolYear),
    };
  };

  it('starts the immersion table with the school year the report is written in', async () => {
    const { immersion, cambridge } = await pathYears(new Date(2026, 11, 9), '5 lat');

    expect(immersion).toEqual(['2026-2027', '2027-2028', '2028-2029']);
    expect(cambridge).toEqual(['2029-2030', '2030-2031']);
  });

  it('keeps a June report in the school year that began the September before', async () => {
    const { immersion } = await pathYears(new Date(2027, 5, 20), '5 lat');

    expect(immersion[0]).toBe('2026-2027');
  });

  it('gives every row a year for the youngest age', async () => {
    const { immersion, cambridge } = await pathYears(new Date(2026, 11, 9), '4 lata');

    expect([...immersion, ...cambridge]).toEqual([
      '2026-2027',
      '2027-2028',
      '2028-2029',
      '2029-2030',
      '2030-2031',
      '2031-2032',
    ]);
  });

  it('names the file after the first path year', async () => {
    const component: TeddyEddieReportComponent = await openForm(new Date(2026, 11, 9));
    component.form.patchValue({ studentName: 'Anna Nowak' });

    expect(captureDownloadFileName(() => component.generatePDF(component.form))).toBe(
      'Anna-Nowak_teddy_eddie_report_2026-27'
    );
  });

  it('still downloads a report with no student name', async () => {
    const component: TeddyEddieReportComponent = await openForm(new Date(2026, 11, 9));

    expect(captureDownloadFileName(() => component.generatePDF(component.form))).toBe(
      '_teddy_eddie_report_2026-27'
    );
  });
});

describe('TeddyEddieReportComponent — template boundary', () => {
  let component: TeddyEddieReportComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeddyEddieReportComponent],
      providers: providers(RECORDED_TODAY),
    }).compileComponents();

    const fixture: ComponentFixture<TeddyEddieReportComponent> = TestBed.createComponent(TeddyEddieReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describeTemplatePartition('teddyEddie', () => component.form, {
    identity: TEDDY_EDDIE_STUDENT_IDENTITY_FIELDS,
    perStudent: TEDDY_EDDIE_PER_STUDENT_FIELDS,
    unreachable: TEDDY_EDDIE_UNREACHABLE_FIELDS,
  });
});

describe('TeddyEddieReportComponent — student picker wiring', () => {
  let component: TeddyEddieReportComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeddyEddieReportComponent],
      providers: providers(RECORDED_TODAY),
    }).compileComponents();

    const fixture: ComponentFixture<TeddyEddieReportComponent> = TestBed.createComponent(TeddyEddieReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  /** Everything but `studentName`, the one identity field this form holds. */
  const untouchedByPick = (): Record<string, unknown> => {
    const value: Record<string, unknown> = { ...component.form.getRawValue() };

    delete value['studentName'];

    return value;
  };

  it('hands the picker the full name and leaves name, sex and class at their defaults', () => {
    component.form.patchValue({ studentName: 'Jan Kowalski', name: 'Janek', age: '5 lat' });

    expect(component.studentIdentity()).toEqual({
      studentName: 'Jan Kowalski',
      name: null,
      sex: null,
      class: null,
    });
  });

  it('hands the picker an empty name while the form has none', () => {
    expect(component.studentIdentity()).toEqual({ studentName: '', name: null, sex: null, class: null });
  });

  it('writes a pick into the full name only', () => {
    component.form.patchValue({ age: '5 lat', name: 'Janek' });
    component.teddyEddieArray.at(0).patchValue({ course: 'Teddy Eddie' });
    const before: Record<string, unknown> = untouchedByPick();

    component.applyStudentIdentity({
      studentName: 'Anna Nowak',
      name: 'Ania',
      sex: Sex.FEMALE,
      class: 'Klasa 3 SP',
    });

    expect(component.form.getRawValue().studentName).toBe('Anna Nowak');
    expect(untouchedByPick()).toEqual(before);
  });

  it('updates the identity it hands over after a pick', () => {
    component.applyStudentIdentity({ studentName: 'Anna Nowak', name: null, sex: null, class: null });

    expect(component.studentIdentity().studentName).toBe('Anna Nowak');
  });
});

describe('TeddyEddieReportComponent — age builds the path', () => {
  let component: TeddyEddieReportComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeddyEddieReportComponent],
      providers: providers(RECORDED_TODAY),
    }).compileComponents();

    const fixture: ComponentFixture<TeddyEddieReportComponent> = TestBed.createComponent(TeddyEddieReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const pathRows = (): { ages: string[]; classes: string[] } => {
    const value = component.form.getRawValue();

    return {
      ages: (value.teddyEddieArray as { studentsAge: string }[]).map((row) => row.studentsAge),
      classes: (value.developmentLanguageSkillsArray as { classInSchool: string }[]).map((row) => row.classInSchool),
    };
  };

  it('has no path before an age is chosen', () => {
    expect(pathRows()).toEqual({ ages: [], classes: [] });
  });

  it('builds the immersion rows from the age and the Cambridge path from Klasa 2 SP on a write to age', () => {
    component.form.patchValue({ age: '5 lat' });

    expect(pathRows()).toEqual({
      ages: ['5 lat', '6 lat', 'Klasa 1 SP'],
      classes: ['Klasa 2 SP', 'Klasa 3 SP'],
    });
  });

  it('rebuilds both tables when the age changes', () => {
    component.form.patchValue({ age: '5 lat' });
    component.form.patchValue({ age: '4 lata' });

    expect(pathRows().ages).toEqual(['4 lata', '5 lat', '6 lat', 'Klasa 1 SP']);
    expect(pathRows().classes).toEqual(['Klasa 2 SP', 'Klasa 3 SP']);
  });

  it('builds no path from an age written as null', () => {
    component.form.patchValue({ age: null });

    expect(pathRows()).toEqual({ ages: [], classes: [] });
  });

  it('builds no path from a value that is not an age option', () => {
    component.form.patchValue({ age: '9 lat' });

    expect(pathRows()).toEqual({ ages: [], classes: [] });
  });

  it('empties both paths when the form is reset after an age was chosen', () => {
    component.form.patchValue({ age: '5 lat' });
    component.form.reset();

    expect(pathRows()).toEqual({ ages: [], classes: [] });
    expect(component['immersionYearsInReport']()).toBeNull();
    expect(component['cambridgeYearsInReport']()).toBeNull();
  });
});

describe('TeddyEddieReportComponent — section summaries', () => {
  let component: TeddyEddieReportComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeddyEddieReportComponent],
      providers: providers(RECORDED_TODAY),
    }).compileComponents();

    const fixture: ComponentFixture<TeddyEddieReportComponent> = TestBed.createComponent(TeddyEddieReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('says only the prefilled date on an untouched form', () => {
    expect(component['contextSummary']()).toEqual({ studentName: '', age: '' });
    expect(component['basicSummary']()).toBe('12.06.2026');
    expect(component['immersionYearsInReport']()).toBeNull();
    expect(component['cambridgeYearsInReport']()).toBeNull();
  });

  it('shows the student and the age on the context card', () => {
    component.form.patchValue({ studentName: 'Anna Nowak', age: '5 lat' });

    expect(component['contextSummary']()).toEqual({ studentName: 'Anna Nowak', age: '5 lat' });
  });

  it('joins name, age and date in Basic information, leaving empty parts out', () => {
    component.form.patchValue({ studentName: 'Anna Nowak', date: new Date(2026, 5, 12) });

    expect(component['basicSummary']()).toBe('Anna Nowak · 12.06.2026');

    component.form.patchValue({ age: '6 lat' });

    expect(component['basicSummary']()).toBe('Anna Nowak · 6 lat · 12.06.2026');
  });

  it('counts the years that go into the PDF, leaving skipped rows out', () => {
    component.form.patchValue({ age: '5 lat' });

    expect(component['immersionYearsInReport']()).toBe(3);
    expect(component['cambridgeYearsInReport']()).toBe(2);

    component.teddyEddieArray.at(1).patchValue({ shouldDeleteRow: true });
    component.developmentLanguageSkillsArray.at(0).patchValue({ shouldDeleteRow: true });

    expect(component['immersionYearsInReport']()).toBe(2);
    expect(component['cambridgeYearsInReport']()).toBe(1);
  });
});

describe('TeddyEddieReportComponent — template panel wiring', () => {
  let component: TeddyEddieReportComponent;
  let fixture: ComponentFixture<TeddyEddieReportComponent>;

  const immersionRows = (): FormArray => component.form.get('teddyEddieArray') as FormArray;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TeddyEddieReportComponent],
      providers: providers(RECORDED_TODAY),
    }).compileComponents();

    fixture = TestBed.createComponent(TeddyEddieReportComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('mounts the Teddy Eddie template panel beside the picker', () => {
    const panel = fixture.debugElement.query(By.directive(TemplatePanelComponent));

    expect(panel).not.toBeNull();
    expect((panel.componentInstance as TemplatePanelComponent<'teddyEddie'>).kind()).toBe('teddyEddie');
  });

  it('hands the panel the date and the age the form holds, kept current', () => {
    expect(component.templateFields()).toEqual({ date: null, age: null });

    component.form.patchValue({ studentName: 'Ola', age: '4 lata', date: new Date(2026, 5, 12) });

    expect(component.templateFields()).toEqual({ date: '2026-06-12', age: '4 lata' });
  });

  it('writes the date and the age, leaving the name untouched, and builds the paths', () => {
    component.form.patchValue({ studentName: 'Ola Nowak' });

    component.applyTemplateFields({ date: '2026-06-12', age: '4 lata' });

    expect(component.form.controls['studentName'].value).toBe('Ola Nowak');
    expect(component.collectTemplateFields()).toEqual({ date: '2026-06-12', age: '4 lata' });
    expect(immersionRows().length).toBeGreaterThan(0);
  });

  it('keeps the path rows the teacher filled when the age is the same', () => {
    component.form.patchValue({ age: '4 lata' });
    immersionRows().at(0).patchValue({ course: 'Teddy Eddie 1' });

    component.applyTemplateFields({ date: '2026-06-12', age: '4 lata' });

    expect(immersionRows().at(0).value.course).toBe('Teddy Eddie 1');
  });

  it('rebuilds the paths when the age differs', () => {
    component.form.patchValue({ age: '4 lata' });
    immersionRows().at(0).patchValue({ course: 'Teddy Eddie 1' });
    const rowsAtFour: number = immersionRows().length;

    component.applyTemplateFields({ date: null, age: '5 lat' });

    expect(immersionRows().length).toBe(rowsAtFour - 1);
    expect(immersionRows().at(0).value.course).toBeNull();
  });

  it('does not count an applied template as typing', () => {
    component.applyTemplateFields({ date: '2026-06-12', age: '4 lata' });

    expect(component.form.dirty).toBeFalse();
  });
});

describe('TeddyEddieReportComponent — "Generuj PDF" on a phone (S-28)', () => {
  let component: TeddyEddieReportComponent;
  let fixture: ComponentFixture<TeddyEddieReportComponent>;
  let isPhone: WritableSignal<boolean>;

  beforeEach(async () => {
    isPhone = signal(true);
    await TestBed.configureTestingModule({
      imports: [TeddyEddieReportComponent],
      providers: [
        ...providers(RECORDED_TODAY),
        { provide: LayoutService, useValue: { isDesktop: signal(false), isPhone } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TeddyEddieReportComponent);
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
