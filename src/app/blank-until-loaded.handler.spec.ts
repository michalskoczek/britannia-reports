import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  provideMissingTranslationHandler,
  provideTranslateService,
  TranslatePipe,
  TranslateService,
} from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { BlankUntilLoadedHandler } from './blank-until-loaded.handler';

@Component({
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ 'auth.signInTitle' | translate }}|{{ 'Jan Kowalski' | translate }}`,
})
class HostComponent {}

describe('BlankUntilLoadedHandler', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<HostComponent>;

  const text = (): string => {
    fixture.detectChanges();

    return fixture.nativeElement.textContent;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        provideTranslateService({
          lang: 'pl',
          fallbackLang: 'pl',
          loader: provideTranslateHttpLoader({ prefix: '/i18n/', suffix: '.json' }),
          missingTranslationHandler: provideMissingTranslationHandler(BlankUntilLoadedHandler),
        }),
      ],
    });

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(HostComponent);
  });

  it('shows no raw key while the first translation file is loading', () => {
    expect(text()).toBe('|');
  });

  it('shows the translation, and an unknown key as itself, once the file arrives', () => {
    text();

    http.expectOne('/i18n/pl.json').flush({ auth: { signInTitle: 'Zaloguj się' } });

    expect(text()).toBe('Zaloguj się|Jan Kowalski');
  });

  it('shows the keys, not a blank screen, when the first file fails to load', () => {
    spyOn(console, 'warn');
    text();

    http.expectOne('/i18n/pl.json').error(new ProgressEvent('error'));

    expect(text()).toBe('auth.signInTitle|Jan Kowalski');
  });

  it('keeps the current language while the next one is loading', () => {
    text();
    http.expectOne('/i18n/pl.json').flush({ auth: { signInTitle: 'Zaloguj się' } });

    TestBed.inject(TranslateService).use('en');
    expect(text()).toBe('Zaloguj się|Jan Kowalski');

    http.expectOne('/i18n/en.json').flush({ auth: { signInTitle: 'Sign in' } });
    expect(text()).toBe('Sign in|Jan Kowalski');
  });
});
