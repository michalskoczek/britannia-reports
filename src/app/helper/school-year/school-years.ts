/** A school year in Poland starts on 1 September; `Date.getMonth()` counts from 0. */
export const SCHOOL_YEAR_START_MONTH = 8;

/**
 * The school year `today` falls in, then the ones after it, as `YYYY-YYYY`: from 1 September 2026
 * to 31 August 2027 the first is `2026-2027`. A year-end report written in June still belongs to the
 * year that began the September before.
 */
export const schoolYearsFrom = (today: Date, count: number): string[] => {
  const firstStart: number =
    today.getMonth() >= SCHOOL_YEAR_START_MONTH ? today.getFullYear() : today.getFullYear() - 1;

  return Array.from({ length: count }, (_: unknown, index: number) => {
    const start: number = firstStart + index;

    return `${start}-${start + 1}`;
  });
};

/**
 * A path year as file names write it: `2026-2027` becomes `2026-27`. Takes what `schoolYearsFrom`
 * returns, so the input is always `YYYY-YYYY`.
 */
export const shortSchoolYear = (schoolYear: string): string => {
  const [start, end] = schoolYear.split('-');

  return `${start}-${end.slice(-2)}`;
};
