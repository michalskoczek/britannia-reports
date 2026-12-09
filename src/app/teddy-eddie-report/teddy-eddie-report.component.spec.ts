import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';

import { TeddyEddieReportComponent } from './teddy-eddie-report.component';
import { translateTestingProviders } from '../shared/testing/translate-testing';
import { teddyEddieFixtures } from '../shared/testing/pdf-fidelity/fixtures/teddy-eddie-report.fixture';
import { teddyEddieEdgeFixtures } from '../shared/testing/pdf-fidelity/fixtures/edge/teddy-eddie-report.edge.fixture';
import {
  captureDownloadFileName,
  capturePdfDefinition,
  renderToBlob,
} from '../shared/testing/pdf-fidelity/render-pdf';
import { TODAY } from '../shared/today';

/** Inside 2025-2026, like the PDF-fidelity capture, so the recorded fixtures keep their years. */
const RECORDED_TODAY = new Date(2026, 5, 12);

const providers = (today: Date) => [
  ...translateTestingProviders,
  { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
  provideNativeDateAdapter(),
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

      // `downloadPDF` is what the template's button calls (teddy-eddie-report.component.html:38).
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
