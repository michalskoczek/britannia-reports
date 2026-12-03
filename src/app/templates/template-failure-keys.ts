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
  'permission-denied': 'templates.errors.permissionDenied',
  offline: 'templates.errors.offline',
  unknown: 'templates.errors.unknown',
};

/**
 * Failures about what the teacher typed, as opposed to what the store did.
 *
 * These get an inline message next to the name field rather than a snackbar: a
 * message that disappears on its own is the wrong shape for one that has to stay
 * readable while the name is being fixed.
 */
export const NAME_FAILURES: readonly TemplatesFailure[] = ['name-required', 'name-too-long', 'name-invalid', 'name-taken'];
