import { ReCaptchaEnterpriseProvider, ReCaptchaV3Provider } from '@angular/fire/app-check';

import { environment as production } from '../environments/environment.prod';
import { environment as staging } from '../environments/environment.staging';
import { appCheckProviderFor } from './app-check-provider';

describe('appCheckProviderFor', () => {
  it('builds the classic v3 provider for a recaptcha-v3 environment', () => {
    const provider = appCheckProviderFor({ appCheckProvider: 'recaptcha-v3', recaptchaSiteKey: 'site-key' });

    expect(provider).toBeInstanceOf(ReCaptchaV3Provider);
  });

  it('builds the Enterprise provider for a recaptcha-enterprise environment', () => {
    const provider = appCheckProviderFor({ appCheckProvider: 'recaptcha-enterprise', recaptchaSiteKey: 'site-key' });

    expect(provider).toBeInstanceOf(ReCaptchaEnterpriseProvider);
  });

  // App Check is enforced in both projects: a provider that does not match the registered key
  // fails every attestation and locks every teacher out.
  it('keeps production and staging on the Enterprise provider their keys belong to', () => {
    expect(production.appCheckProvider).toBe('recaptcha-enterprise');
    expect(staging.appCheckProvider).toBe('recaptcha-enterprise');
  });

  it('gives production and staging separate keys, each bound to its own domains', () => {
    expect(production.recaptchaSiteKey).not.toBe(staging.recaptchaSiteKey);
  });
});
