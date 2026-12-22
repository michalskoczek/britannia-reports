import { ReportDate } from './report-date';

describe('ReportDate', () => {
  let today: Date;
  let reportDate: ReportDate;

  beforeEach(() => {
    today = new Date(2026, 11, 22, 14, 30);
    reportDate = new ReportDate(() => new Date(today));
  });

  it('fills an empty date with today and keeps a given one', () => {
    const given: Date = new Date(2026, 5, 12);

    expect(reportDate.prefill()).toEqual(today);
    expect(reportDate.orPrefill(null)).toEqual(today);
    expect(reportDate.orPrefill(given)).toBe(given);
  });

  it('does not count the date it filled in as chosen, but counts the same day from elsewhere', () => {
    const prefilled: Date = reportDate.prefill();
    const sameDay: Date = new Date(today);

    expect(reportDate.chosen(prefilled)).toBeNull();
    expect(reportDate.chosen(sameDay)).toBe(sameDay);
    expect(reportDate.chosen(null)).toBeNull();
  });

  it('prints today for an empty date, as of the moment of printing', () => {
    reportDate.prefill();
    today = new Date(2026, 11, 23);

    expect(reportDate.print(null)).toBe('23.12.2026');
    expect(reportDate.print(undefined)).toBe('23.12.2026');
  });

  it('prints a filled date as it is, a Date or a Moment-like value', () => {
    const date: Date = new Date(2026, 5, 12);

    expect(reportDate.print(date)).toBe('12.06.2026');
    expect(reportDate.print({ valueOf: () => date.getTime() })).toBe('12.06.2026');
  });
});
