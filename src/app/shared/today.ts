import { InjectionToken } from '@angular/core';

/**
 * Today's date, behind a token so specs and the PDF-fidelity capture can pin it. The year-end form
 * derives its school years from it (`helper/school-year/school-years.ts`); a fixed date keeps the
 * recorded fixtures producing the same PDF on any day.
 */
export const TODAY = new InjectionToken<() => Date>('TODAY', {
  providedIn: 'root',
  factory: () => () => new Date(),
});
