import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  provideMissingTranslationHandler,
  provideTranslateService,
  TranslateLoader,
  TranslatePipe,
  TranslationObject,
} from '@ngx-translate/core';
import { Subject } from 'rxjs';
import { BlankUntilLoadedHandler } from './blank-until-loaded.handler';

@Component({
  imports: [TranslatePipe],
  template: `{{ 'auth.signInTitle' | translate }}|{{ 'Jan Kowalski' | translate }}`,
})
class HostComponent {}

describe('BlankUntilLoadedHandler', () => {
  let file: Subject<TranslationObject>;
  let fixture: ComponentFixture<HostComponent>;

  const text = (): string => {
    fixture.detectChanges();

    return fixture.nativeElement.textContent;
  };

  beforeEach(() => {
    file = new Subject<TranslationObject>();

    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideTranslateService({
          lang: 'pl',
          fallbackLang: 'pl',
          missingTranslationHandler: provideMissingTranslationHandler(BlankUntilLoadedHandler),
        }),
        { provide: TranslateLoader, useValue: { getTranslation: () => file } },
      ],
    });

    fixture = TestBed.createComponent(HostComponent);
  });

  it('shows no raw key while the first translation file is loading', () => {
    expect(text()).toBe('|');
  });

  it('shows the translation, and an unknown key as itself, once the file arrives', () => {
    text();

    file.next({ auth: { signInTitle: 'Zaloguj się' } });
    file.complete();

    expect(text()).toBe('Zaloguj się|Jan Kowalski');
  });
});
