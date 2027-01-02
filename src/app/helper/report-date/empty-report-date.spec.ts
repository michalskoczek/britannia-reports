import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { provideNativeDateAdapter } from '@angular/material/core';

import { CambridgeReportComponent } from '../../cambridge-report/cambridge-report.component';
import { TemplateFieldsByKind, TemplateKind } from '../../model/report-template.interface';
import { SemestrReportComponent } from '../../semestr-report/semestr-report.component';
import { capturePdfDefinition } from '../../shared/testing/pdf-fidelity/render-pdf';
import { semestrReportTestingProviders } from '../../shared/testing/semestr-report-testing';
import { translateTestingProviders } from '../../shared/testing/translate-testing';
import { animationsDisabledTestingProviders } from '../../shared/testing/animations-testing';
import { TODAY } from '../../shared/today';
import { PdfPreviewService } from '../../shell/pdf-preview.service';
import { TeddyEddieReportComponent } from '../../teddy-eddie-report/teddy-eddie-report.component';
import { TEMPLATE_DOMAINS } from '../../templates/template-domain';
import { TemplatesService } from '../../templates/templates.service';
import { YearReportComponent } from '../../year-report/year-report.component';

/** What the four report components share, as far as the report date goes. */
interface DatedReport {
  form: FormGroup;
  generatePDF(form: FormGroup): void;
  collectTemplateFields(): object;
  applyTemplateFields(fields: object): void;
}

const REPORTS: { kind: TemplateKind; type: Type<unknown> }[] = [
  { kind: 'semester', type: SemestrReportComponent },
  { kind: 'year', type: YearReportComponent },
  { kind: 'teddyEddie', type: TeddyEddieReportComponent },
  { kind: 'cambridge', type: CambridgeReportComponent },
];

REPORTS.forEach(({ kind, type }) => {
  describe(`an empty report date in the ${kind} report (#163)`, () => {
    const TODAY_PINNED = new Date(2026, 11, 22, 14, 30);
    const TODAY_PRINTED = '22.12.2026';

    let report: DatedReport;

    const date = () => report.form.controls['date'];
    const defaults = (): TemplateFieldsByKind[TemplateKind] => ({ ...TEMPLATE_DOMAINS[kind].defaults });
    const printed = (): string => {
      report.form.patchValue({ studentName: 'Jan Kowalski' });

      return JSON.stringify(capturePdfDefinition(() => report.generatePDF(report.form)));
    };
    const previewed = (): string => JSON.stringify(TestBed.inject(PdfPreviewService).definition());

    beforeEach(async () => {
      await TestBed.configureTestingModule({
        providers: [
          ...translateTestingProviders,
          ...animationsDisabledTestingProviders,
          provideNativeDateAdapter(),
          ...semestrReportTestingProviders(),
          { provide: TODAY, useValue: () => new Date(TODAY_PINNED) },
        ],
      }).compileComponents();

      const fixture = TestBed.createComponent(type);
      report = fixture.componentInstance as DatedReport;
      fixture.detectChanges();
    });

    it("opens with today's date, which does not count as typing", () => {
      expect(date().value).toEqual(TODAY_PINNED);
      expect(report.form.dirty).toBeFalse();
      expect(printed()).toContain(TODAY_PRINTED);
    });

    it("prints today's date after the teacher clears it, in the preview and the PDF", () => {
      date().setValue(null);

      expect(date().value).toBeNull();
      [previewed(), printed()].forEach((definition: string) => {
        expect(definition).toContain(TODAY_PRINTED);
        expect(definition).not.toContain('1970');
      });
    });

    it('prints a chosen date', () => {
      date().setValue(new Date(2026, 5, 12));

      expect(printed()).toContain('12.06.2026');
      expect(printed()).not.toContain(TODAY_PRINTED);
    });

    it('is not stored in a template, unlike a chosen date', () => {
      expect(report.collectTemplateFields()).toEqual(defaults());

      date().setValue(new Date(TODAY_PINNED));

      expect(report.collectTemplateFields()).toEqual({ ...defaults(), date: '2026-12-22' });
    });

    it('is not listed as something a template would overwrite', () => {
      const fields = { ...defaults(), date: '2026-06-12' };
      const current = report.collectTemplateFields() as TemplateFieldsByKind[TemplateKind];

      expect(TestBed.inject(TemplatesService).diff(kind, fields, current)).toEqual({ overwritten: [], cleared: [] });
    });

    it("is today's again after a template without a date, and still not stored", () => {
      date().setValue(new Date(2026, 5, 12));

      report.applyTemplateFields(defaults());

      expect(date().value).toEqual(TODAY_PINNED);
      expect(report.collectTemplateFields()).toEqual(defaults());
    });

    it('gives way to the date of a template that has one', () => {
      report.applyTemplateFields({ ...defaults(), date: '2026-06-12' });

      expect(date().value).toEqual(new Date(2026, 5, 12));
      expect(report.collectTemplateFields()).toEqual({ ...defaults(), date: '2026-06-12' });
    });
  });
});
