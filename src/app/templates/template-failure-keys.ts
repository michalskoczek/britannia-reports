/**
 * How a `TemplatesFailure` is said to a teacher. Shared by the panel in the
 * semester report and the Templates screen. Data only, no Angular imports.
 */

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
