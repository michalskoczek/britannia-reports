import { toCalendarDate, toControlDate, toNativeDate } from './calendar-date';

describe('calendar-date', () => {
  describe('toNativeDate', () => {
    it('keeps a Date, parses a calendar string as local midnight and unwraps a Moment-like value', () => {
      const date: Date = new Date(2026, 5, 15);

      expect(toNativeDate(date)).toBe(date);
      expect(toNativeDate('2026-06-15')).toEqual(new Date(2026, 5, 15));
      expect(toNativeDate({ toDate: () => date })).toBe(date);
    });

    it('gives null for anything else', () => {
      expect(toNativeDate('15.06.2026')).toBeNull();
      expect(toNativeDate(null)).toBeNull();
      expect(toNativeDate(42)).toBeNull();
    });
  });

  describe('toCalendarDate', () => {
    it('writes the local calendar day, padded, whatever the control holds', () => {
      expect(toCalendarDate(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
      expect(toCalendarDate({ toDate: () => new Date(2026, 11, 31) })).toBe('2026-12-31');
      expect(toCalendarDate('2026-06-15')).toBe('2026-06-15');
    });

    it('gives null for an empty or invalid control value', () => {
      expect(toCalendarDate(null)).toBeNull();
      expect(toCalendarDate(new Date(Number.NaN))).toBeNull();
    });
  });

  describe('toControlDate', () => {
    it('reads a stored calendar date as local midnight', () => {
      expect(toControlDate('2026-06-15')).toEqual(new Date(2026, 5, 15));
    });

    it('gives null for anything that is not a stored calendar date', () => {
      expect(toControlDate(null)).toBeNull();
      expect(toControlDate(new Date(2026, 5, 15))).toBeNull();
      expect(toControlDate('2026-6-15')).toBeNull();
    });

    it('round-trips with toCalendarDate', () => {
      expect(toCalendarDate(toControlDate('2026-02-28'))).toBe('2026-02-28');
    });
  });
});
