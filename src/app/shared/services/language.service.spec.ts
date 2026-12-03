import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { translateTestingProviders } from '../testing/translate-testing';
import { LanguageService } from './language.service';

describe('LanguageService', () => {
  let language: LanguageService;
  let translate: TranslateService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...translateTestingProviders] });
    language = TestBed.inject(LanguageService);
    translate = TestBed.inject(TranslateService);
  });

  it('starts in Polish with Polish as the fallback', () => {
    expect(language.current()).toBe('pl');
    expect(translate.getFallbackLang()).toBe('pl');
  });

  it('switches the language both ways', () => {
    language.use('en');
    expect(language.current()).toBe('en');
    expect(translate.getCurrentLang()).toBe('en');

    language.use('pl');
    expect(language.current()).toBe('pl');
  });
});
