import { MissingTranslationHandler, MissingTranslationHandlerParams } from '@ngx-translate/core';

/**
 * Renders nothing until the first translation file arrives, instead of raw keys
 * such as `auth.signInTitle`. `ngx-translate` 17 did this by itself; 18 does not.
 *
 * Once any file is loaded an unknown key comes back as itself. `app-select`
 * relies on that to show student names.
 */
export class BlankUntilLoadedHandler implements MissingTranslationHandler {
  public handle({ key, translateService }: MissingTranslationHandlerParams): string {
    return translateService.getLangs().length === 0 ? '' : key;
  }
}
