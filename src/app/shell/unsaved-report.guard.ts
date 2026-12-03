import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { SessionService } from '../auth/session.service';
import { UnsavedReportService } from './unsaved-report.service';

/**
 * Asks before a route change drops a typed report.
 *
 * A session that is no longer authorized passes: keeping someone on a report
 * they have no access to any more would block the way to the sign-in screen.
 */
export const unsavedReportGuard: CanDeactivateFn<unknown> = (): boolean | Promise<boolean> =>
  inject(SessionService).state().status === 'authorized' ? inject(UnsavedReportService).confirmLeave() : true;
