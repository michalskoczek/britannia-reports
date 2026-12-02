import { AppCheckOptions, ReCaptchaEnterpriseProvider, ReCaptchaV3Provider } from '@angular/fire/app-check';

import { Environment } from '../environments/environment.model';

/**
 * Builds the App Check provider an environment asks for.
 *
 * Every environment uses reCAPTCHA Enterprise (Google Cloud Fraud Defense) since December 2026.
 * Production ran on the classic v3 provider from July 2026 until then; that branch stays here, and
 * the old key stays registered, so the migration can be reverted. The two keys are not interchangeable: a v3 site key
 * only works with `ReCaptchaV3Provider`, an Enterprise key only with `ReCaptchaEnterpriseProvider`
 * — the wrong pairing fails attestation, which shows up as `permission-denied` on Firestore
 * once enforcement is on.
 */
export function appCheckProviderFor(env: Pick<Environment, 'appCheckProvider' | 'recaptchaSiteKey'>): AppCheckOptions['provider'] {
  return env.appCheckProvider === 'recaptcha-enterprise'
    ? new ReCaptchaEnterpriseProvider(env.recaptchaSiteKey)
    : new ReCaptchaV3Provider(env.recaptchaSiteKey);
}
