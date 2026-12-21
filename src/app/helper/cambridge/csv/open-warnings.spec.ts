import { CambridgeReportValue, ImportWarning } from '../../../model/cambridge-import.interface';
import { courses, teachers } from '../../../shared/select-values';
import { WARNING_KEYS } from './match-options';
import { openWarnings } from './open-warnings';
import { emptyCambridgeReport } from './read-cambridge-csv';

const warning = (field: string, part?: string): ImportWarning =>
  part === undefined ? { field, original: 'x' } : { field, original: 'x', part };

const report = (overrides: Partial<CambridgeReportValue> = {}): CambridgeReportValue => ({
  ...emptyCambridgeReport(),
  ...overrides,
});

describe('openWarnings', () => {
  it('keeps every warning of an empty report, in order', () => {
    const warnings: ImportWarning[] = [
      warning(WARNING_KEYS.signature),
      warning(WARNING_KEYS.class),
      warning(WARNING_KEYS.date),
    ];

    expect(openWarnings(warnings, report())).toEqual(warnings);
  });

  describe('a field of the report', () => {
    const cases: [string, Partial<CambridgeReportValue>][] = [
      [WARNING_KEYS.date, { date: new Date(2026, 5, 10) }],
      [WARNING_KEYS.class, { class: '3b' }],
      [WARNING_KEYS.teacher, { teachers: [teachers[0]] }],
      [WARNING_KEYS.course, { course: courses[0] }],
      [WARNING_KEYS.typeOfExam, { typeOfExam: 'Cambridge STARTERS' }],
      [WARNING_KEYS.recommendation, { examRecommendationOptions: '1' }],
      [WARNING_KEYS.signature, { signature: teachers[0] }],
    ];

    cases.forEach(([field, filled]: [string, Partial<CambridgeReportValue>]) => {
      it(`settles ${field} once it is filled`, () => {
        expect(openWarnings([warning(field)], report())).toHaveSize(1);
        expect(openWarnings([warning(field)], report(filled))).toEqual([]);
      });
    });

    it('keeps the teacher warning open for an empty list of teachers', () => {
      expect(openWarnings([warning(WARNING_KEYS.teacher)], report({ teachers: [] }))).toHaveSize(1);
    });

    it('brings a warning back when its field is cleared again', () => {
      const warnings: ImportWarning[] = [warning(WARNING_KEYS.class)];

      expect(openWarnings(warnings, report({ class: '3b' }))).toEqual([]);
      expect(openWarnings(warnings, report({ class: '' }))).toEqual(warnings);
    });
  });

  describe('the recommended exam', () => {
    const recommendedExam: ImportWarning[] = [warning(WARNING_KEYS.recommendedExam)];

    it('is settled by a chosen exam', () => {
      expect(
        openWarnings(
          recommendedExam,
          report({ examRecommendationOptions: '3', examRecommendationResult: 'Cambridge A2 Key' })
        )
      ).toEqual([]);
    });

    it('stays open under "take the exam" without an exam', () => {
      expect(openWarnings(recommendedExam, report({ examRecommendationOptions: '3' }))).toHaveSize(1);
    });

    it('is settled by "next test" or "not this year", which have no exam to fill in', () => {
      expect(openWarnings(recommendedExam, report({ examRecommendationOptions: '1' }))).toEqual([]);
      expect(openWarnings(recommendedExam, report({ examRecommendationOptions: '2' }))).toEqual([]);
    });

    it('stays open without a recommendation', () => {
      expect(openWarnings(recommendedExam, report())).toHaveSize(1);
    });
  });

  describe('a part of the exam', () => {
    const starters = (speaking: CambridgeReportValue['speakingA1Array']): CambridgeReportValue =>
      report({ typeOfExam: 'Cambridge STARTERS', speakingA1Array: speaking });

    it('settles a score once a test of the part has one', () => {
      const warnings: ImportWarning[] = [warning(WARNING_KEYS.score, 'Speaking')];

      expect(openWarnings(warnings, starters([{ date: null, score: null, result: null }]))).toHaveSize(1);
      expect(
        openWarnings(
          warnings,
          starters([
            { date: null, score: null, result: null },
            { date: null, score: 80, result: null },
          ])
        )
      ).toEqual([]);
    });

    it('settles a date and a decision each by its own value', () => {
      const warnings: ImportWarning[] = [
        warning(WARNING_KEYS.date, 'Speaking'),
        warning(WARNING_KEYS.decision, 'Speaking'),
      ];

      expect(openWarnings(warnings, starters([{ date: new Date(2026, 5, 10), score: null, result: null }]))).toEqual([
        warnings[1],
      ]);
      expect(openWarnings(warnings, starters([{ date: null, score: null, result: 'Pass' }]))).toEqual([warnings[0]]);
    });

    it('reads the part under the current exam type, Reading being reading and writing in YLE', () => {
      const warnings: ImportWarning[] = [warning(WARNING_KEYS.score, 'Reading')];
      const term = [{ date: null, score: 60, result: null }];

      expect(
        openWarnings(warnings, report({ typeOfExam: 'Cambridge MOVERS', writingAndReadingA1Array: term }))
      ).toEqual([]);
      expect(
        openWarnings(warnings, report({ typeOfExam: 'Cambridge A2 Key for Schools', writingAndReadingA1Array: term }))
      ).toHaveSize(1);
    });

    it('stays open for a part the current exam type does not have', () => {
      const warnings: ImportWarning[] = [warning(WARNING_KEYS.score, 'Use_of_English')];

      expect(openWarnings(warnings, starters([{ date: null, score: 80, result: null }]))).toHaveSize(1);
      expect(openWarnings(warnings, report())).toHaveSize(1);
    });
  });

  it('keeps a warning of a field it does not know open', () => {
    expect(openWarnings([warning('cambridgeGroup.warning.unknown')], report({ class: '3b' }))).toHaveSize(1);
  });
});
