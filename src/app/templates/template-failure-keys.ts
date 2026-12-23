/**
 * How a `TemplatesFailure` is said to a teacher. Shared by the panel in the
 * semester report and the Templates screen. Data only, no Angular imports.
 */

import { SnackbarMessage } from '../shared/components/snackbar/snackbar-message';
import { TemplatesFailure } from './templates.service';

/**
 * One message per failure the service can name.
 *
 * A total record rather than a lookup with a fallback: a new member of
 * `TemplatesFailure` fails to compile here instead of reaching a teacher as
 * "something went wrong".
 */
export const FAILURE_KEYS: Readonly<Record<TemplatesFailure, string>> = {
  'not-signed-in': 'templates.errors.notSignedIn',
  'name-required': 'templates.errors.nameRequired',
  'name-too-long': 'templates.errors.nameTooLong',
  'name-invalid': 'templates.errors.nameInvalid',
  'name-taken': 'templates.errors.nameTaken',
  'not-found': 'templates.errors.notFound',
  'permission-denied': 'templates.errors.permissionDenied',
  offline: 'templates.errors.offline',
  unknown: 'templates.errors.unknown',
};

/**
 * The same failures as a snackbar says them: a type, a title and a description. Total over the union,
 * like `FAILURE_KEYS`, whose texts are the ones shown inline. A failure about a field is shown under
 * that field, so its inline text serves as the title here.
 */
export const FAILURE_MESSAGES: Readonly<Record<TemplatesFailure, SnackbarMessage>> = {
  'not-signed-in': {
    type: 'error',
    title: 'snackbar.sessionExpired.title',
    description: 'snackbar.sessionExpired.description',
  },
  'name-required': { type: 'error', title: FAILURE_KEYS['name-required'] },
  'name-too-long': { type: 'error', title: FAILURE_KEYS['name-too-long'] },
  'name-invalid': { type: 'error', title: FAILURE_KEYS['name-invalid'] },
  'name-taken': { type: 'error', title: FAILURE_KEYS['name-taken'] },
  'not-found': {
    type: 'warning',
    title: 'snackbar.templateGone.title',
    description: 'snackbar.templateGone.description',
  },
  'permission-denied': {
    type: 'error',
    title: 'snackbar.noTemplatesAccess.title',
    description: 'snackbar.noTemplatesAccess.description',
  },
  offline: { type: 'error', title: 'snackbar.offline.title', description: 'snackbar.offline.description' },
  unknown: { type: 'error', title: 'snackbar.failed.title', description: 'snackbar.failed.description' },
};
