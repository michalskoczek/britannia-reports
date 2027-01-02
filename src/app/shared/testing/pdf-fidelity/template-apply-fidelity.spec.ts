import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';

import { CambridgeReportComponent } from '../../../cambridge-report/cambridge-report.component';
import { TeddyEddieReportComponent } from '../../../teddy-eddie-report/teddy-eddie-report.component';
import { YearReportComponent } from '../../../year-report/year-report.component';
import { booksToChoosingTE, courseLevelTE, coursesTE } from '../../development-path';
import { ExamTypes } from '../../enum/exam-type.enum';
import { resultOfExam } from '../../exams';
import { BOOK_CARD_LIST, BOOK_CARD_TITLE } from '../../../helper/report-choices/report-book-choice';
import { MATERIAL_ALL, MATERIAL_OWN_TEXT } from '../../../helper/report-choices/report-material-choice';
import { books, classes, courses, teachers } from '../../select-values';
import { TODAY } from '../../today';
import { semestrReportTestingProviders } from '../semestr-report-testing';
import { translateTestingProviders } from '../translate-testing';
import { animationsDisabledTestingProviders } from '../animations-testing';
import { capturePdfDefinition } from './render-pdf';

/**
 * PDF fidelity of a template apply (S-14, issue #89).
 *
 * A template apply is a new writer of the values the PDF builders read. These specs prove it writes
 * what the teacher's own choices write: one component is filled through the UI's handlers (book and
 * material cards, exam-type chips, the age select), a second one gets the same values through
 * `applyTemplateFields`, both get the same student and assessment values, and the two document
 * definitions handed to pdfmake must be equal. The second component starts from another state on
 * purpose, so a value the apply fails to overwrite or clear would show up in its PDF.
 *
 * Definitions are compared as JSON: pdfmake layouts carry functions, which are new closures per
 * component and carry no content.
 */

type BracketAccess = Record<string, (...args: unknown[]) => void>;

/** Calls a handler the template binds (protected on the component), the way the UI calls it. */
const callHandler = (component: object, name: string, ...args: unknown[]): void =>
  (component as unknown as BracketAccess)[name](...args);

const asJson = (definition: unknown): string => JSON.stringify(definition);

describe('PDF fidelity of a template apply', () => {
  let originalTimeout: number;

  beforeEach(async () => {
    originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
    jasmine.DEFAULT_TIMEOUT_INTERVAL = 30000;

    await TestBed.configureTestingModule({
      providers: [
        ...translateTestingProviders,
        ...animationsDisabledTestingProviders,
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
        { provide: TODAY, useValue: () => new Date(2026, 5, 12) },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
  });

  const create = <T>(type: Type<T>): T => {
    const fixture = TestBed.createComponent(type);
    fixture.detectChanges();

    return fixture.componentInstance;
  };

  describe('year-end report', () => {
    const fillStudent = (component: YearReportComponent): void => {
      component.form.patchValue({ class: classes[6] });
      component.setClasses(classes[6].value);
      component.form.patchValue({
        studentName: 'Anna Nowak',
        eofEvaluation: '5',
        frequency: '94',
        parentDecision: 'Tak',
        additionalComment: 'Anna pracowała systematycznie.',
      });
    };

    const pdf = (component: YearReportComponent): string =>
      asJson(capturePdfDefinition(() => component.generatePDF(component.form)));

    it('prints a coursebook from the list and "all material" the same as the cards do', () => {
      const byHand = create(YearReportComponent);
      callHandler(byHand, 'onBookChoice', BOOK_CARD_LIST);
      (byHand as unknown as { materialChoice: { setValue(value: string): void } }).materialChoice.setValue(MATERIAL_ALL);
      byHand.form.patchValue({
        date: new Date('2026-06-12T00:00:00'),
        course: courses[5],
        teachers: [teachers[0], teachers[3]],
        studentBookTitle: books[12],
        signature: 'BRITANNIA — Regina Raczyńska',
      });
      fillStudent(byHand);

      // Starts from the other book card with a typed title and the "own text" material, so a value
      // the apply leaves behind would reach the PDF.
      const byTemplate = create(YearReportComponent);
      callHandler(byTemplate, 'onBookChoice', BOOK_CARD_TITLE);
      byTemplate.form.patchValue({ ownTitleStudentBook: 'Własny tytuł', realizedMaterial: 'Units 1-3' });
      byTemplate.applyTemplateFields(byHand.collectTemplateFields());
      fillStudent(byTemplate);

      expect(pdf(byTemplate)).toEqual(pdf(byHand));
      expect([byTemplate.isCheckedBook, byTemplate.isCheckedOwnTitle]).toEqual([byHand.isCheckedBook, byHand.isCheckedOwnTitle]);
    });

    it('prints a typed coursebook title and own material text the same as the cards do', () => {
      const byHand = create(YearReportComponent);
      callHandler(byHand, 'onBookChoice', BOOK_CARD_TITLE);
      (byHand as unknown as { materialChoice: { setValue(value: string): void } }).materialChoice.setValue(MATERIAL_OWN_TEXT);
      byHand.form.patchValue({
        date: new Date('2026-06-12T00:00:00'),
        course: courses[2],
        teachers: [teachers[1]],
        ownTitleStudentBook: 'English Plus 2, Oxford',
        realizedMaterial: 'Units 1-9',
      });
      fillStudent(byHand);

      const byTemplate = create(YearReportComponent);
      callHandler(byTemplate, 'onBookChoice', BOOK_CARD_LIST);
      (byTemplate as unknown as { materialChoice: { setValue(value: string): void } }).materialChoice.setValue(MATERIAL_ALL);
      byTemplate.form.patchValue({ studentBookTitle: books[3] });
      byTemplate.applyTemplateFields(byHand.collectTemplateFields());
      fillStudent(byTemplate);

      expect(pdf(byTemplate)).toEqual(pdf(byHand));
      expect([byTemplate.isCheckedBook, byTemplate.isCheckedOwnTitle]).toEqual([byHand.isCheckedBook, byHand.isCheckedOwnTitle]);
    });
  });

  describe('Cambridge report', () => {
    const A2_ARRAYS = ['listeningA2B1Array', 'readingA2B1Array', 'writingA2B1Array', 'speakingA2B1Array'];

    const fillStudent = (component: CambridgeReportComponent): void => {
      const term = [{ date: new Date('2026-05-18T00:00:00'), score: 84, result: resultOfExam[0] }];
      const results: Record<string, unknown> = {};
      A2_ARRAYS.forEach((arrayName: string) => (results[arrayName] = term));

      component.form.patchValue({ studentName: 'Anna Nowak', class: classes[6].value, ...results });
    };

    const pdf = (component: CambridgeReportComponent): string =>
      asJson(capturePdfDefinition(() => component.generatePDF(component.form)));

    it('prints the tests of a template`s exam type the same as the exam-type chip does', () => {
      const byHand = create(CambridgeReportComponent);
      byHand.examTypeChoice.setValue(ExamTypes.A2_KEY);
      byHand.form.patchValue({
        date: new Date('2026-06-12T00:00:00'),
        course: courses[5],
        teachers: [teachers[0]],
        signature: 'BRITANNIA — Regina Raczyńska',
      });
      fillStudent(byHand);

      // Starts with another exam type and its tests filled: the apply must leave none of them behind.
      const byTemplate = create(CambridgeReportComponent);
      byTemplate.examTypeChoice.setValue(ExamTypes.STARTERS);
      byTemplate.form.patchValue({ course: courses[1] });
      byTemplate.applyTemplateFields(byHand.collectTemplateFields());
      fillStudent(byTemplate);

      expect(pdf(byTemplate)).toEqual(pdf(byHand));
    });
  });

  describe('Teddy Eddie report', () => {
    const fillStudent = (component: TeddyEddieReportComponent): void => {
      component.form.patchValue({
        studentName: 'Anna Nowak',
        teddyEddieArray: [{ course: coursesTE[0], courseLevel: courseLevelTE[0], book: booksToChoosingTE[0] }],
      });
    };

    const pdf = (component: TeddyEddieReportComponent): string =>
      asJson(capturePdfDefinition(() => component.downloadPDF()));

    it('prints the paths of a template`s age the same as the age select does', () => {
      const byHand = create(TeddyEddieReportComponent);
      byHand.form.controls['date'].setValue(new Date('2026-06-12T00:00:00'));
      byHand.form.controls['age'].setValue('5 lat');
      fillStudent(byHand);

      // Starts with another age, so the apply has to rebuild both paths.
      const byTemplate = create(TeddyEddieReportComponent);
      byTemplate.form.controls['age'].setValue('4 lata');
      byTemplate.applyTemplateFields(byHand.collectTemplateFields());
      fillStudent(byTemplate);

      expect(pdf(byTemplate)).toEqual(pdf(byHand));
    });
  });
});
