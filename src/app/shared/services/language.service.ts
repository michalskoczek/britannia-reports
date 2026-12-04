import { inject, Injectable, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { LangChangeEvent, TranslateService } from '@ngx-translate/core';
import { map } from 'rxjs';

export type Language = 'pl' | 'en';

const toLanguage = (code: string | null | undefined): Language => (code === 'en' ? 'en' : 'pl');

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate: TranslateService = inject(TranslateService);

  public readonly current: Signal<Language> = toSignal(
    this.translate.onLangChange.pipe(map((event: LangChangeEvent): Language => toLanguage(event.lang))),
    { initialValue: toLanguage(this.translate.getCurrentLang()) },
  );

  constructor() {
    this.translate.setFallbackLang('pl');
  }

  public use(language: Language): void {
    this.translate.use(language);
  }
}
