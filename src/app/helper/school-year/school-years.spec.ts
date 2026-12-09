import { schoolYearsFrom } from './school-years';

describe('schoolYearsFrom', () => {
  it('starts with the school year that began this September', () => {
    expect(schoolYearsFrom(new Date(2026, 11, 9), 3)).toEqual(['2026-2027', '2027-2028', '2028-2029']);
  });

  it('starts a new school year on 1 September', () => {
    expect(schoolYearsFrom(new Date(2026, 8, 1), 1)).toEqual(['2026-2027']);
    expect(schoolYearsFrom(new Date(2026, 7, 31), 1)).toEqual(['2025-2026']);
  });

  it('keeps a June report in the school year that began the September before', () => {
    expect(schoolYearsFrom(new Date(2027, 5, 20), 1)).toEqual(['2026-2027']);
  });

  it('returns as many years as asked for', () => {
    expect(schoolYearsFrom(new Date(2026, 11, 9), 16).length).toBe(16);
    expect(schoolYearsFrom(new Date(2026, 11, 9), 16)[15]).toBe('2041-2042');
  });
});
