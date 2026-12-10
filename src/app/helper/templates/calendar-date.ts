/**
 * The conversion between a date control's value and the `YYYY-MM-DD` calendar date a template
 * stores (`ReportTemplateFields.date`). Shared by the semester form and the template editor, so that
 * applying an edited template gives the same form state, and the same PDF, as one saved from the form.
 */

/** `YYYY-MM-DD`, the shape `ReportTemplateFields.date` is stored in. */
const CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

const parseCalendarDate = (value: string): Date => {
  const [year, month, day]: number[] = value.split('-').map(Number);

  return new Date(year, month - 1, day);
};

/**
 * Whatever the `date` control holds, as a native `Date`.
 *
 * Three types reach here. `app.config.ts` provides the moment adapter and every
 * spec provides the native one, so the control holds a `Moment` in the browser
 * and a `Date` under Karma — and a `YYYY-MM-DD` string if something wrote one
 * directly. `Moment` is duck-typed rather than imported: this file must not
 * depend on which adapter the app happens to be configured with.
 */
export const toNativeDate = (value: unknown): Date | null => {
  if (value instanceof Date) {
    return value;
  }

  if (typeof value === 'string') {
    return CALENDAR_DATE.test(value) ? parseCalendarDate(value) : null;
  }

  if (typeof value === 'object' && value !== null && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }

  return null;
};

/**
 * The `date` control as a calendar date.
 *
 * Read through the local accessors, not `toISOString()`: the stored value is a
 * calendar day with no time and no zone, and going via UTC would move it by one
 * for anyone west of Greenwich.
 */
export const toCalendarDate = (value: unknown): string | null => {
  const date: Date | null = toNativeDate(value);

  if (date === null || Number.isNaN(date.getTime())) {
    return null;
  }

  const month: string = `${date.getMonth() + 1}`.padStart(2, '0');
  const day: string = `${date.getDate()}`.padStart(2, '0');

  return `${date.getFullYear()}-${month}-${day}`;
};

/**
 * A stored calendar date as local midnight.
 *
 * `new Date('2026-06-15')` parses as UTC, and `generatePDF` renders
 * `form.value.date` through `toLocaleDateString` — so handing the control the
 * bare string would print the 14th in any zone behind Greenwich. Both date
 * adapters deserialize a `Date` for display, which keeps the datepicker and the
 * PDF reading the same day whichever one is active.
 */
export const toControlDate = (value: unknown): Date | null =>
  typeof value === 'string' && CALENDAR_DATE.test(value) ? parseCalendarDate(value) : null;
