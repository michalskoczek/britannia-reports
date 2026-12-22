import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_SNACK_BAR_DATA, MatSnackBarRef } from '@angular/material/snack-bar';
import { TranslateService } from '@ngx-translate/core';
import { translateTestingProviders } from '../../testing/translate-testing';
import { SnackbarMessage, SnackbarType } from './snackbar-message';
import { SnackbarComponent } from './snackbar.component';

describe('SnackbarComponent', () => {
  let fixture: ComponentFixture<SnackbarComponent>;
  let snackBarRef: jasmine.SpyObj<MatSnackBarRef<SnackbarComponent>>;

  const render = (message: SnackbarMessage): HTMLElement => {
    snackBarRef = jasmine.createSpyObj<MatSnackBarRef<SnackbarComponent>>('MatSnackBarRef', ['dismiss']);
    TestBed.configureTestingModule({
      imports: [SnackbarComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MAT_SNACK_BAR_DATA, useValue: message },
        { provide: MatSnackBarRef, useValue: snackBarRef },
      ],
    });

    const translate: TranslateService = TestBed.inject(TranslateService);
    translate.setTranslation('pl', { saved: 'Zapisano', details: 'Szczegóły', snackbar: { close: 'Zamknij' } });
    translate.setTranslation('en', { saved: 'Saved', details: 'Details', snackbar: { close: 'Close' } });
    translate.use('pl');

    fixture = TestBed.createComponent(SnackbarComponent);
    fixture.detectChanges();

    return fixture.nativeElement as HTMLElement;
  };

  const textOf = (element: HTMLElement, selector: string): string | undefined =>
    element.querySelector(selector)?.textContent?.trim();

  const icons: { type: SnackbarType; icon: string }[] = [
    { type: 'success', icon: 'check' },
    { type: 'info', icon: 'info' },
    { type: 'warning', icon: 'warning' },
    { type: 'error', icon: 'priority_high' },
  ];

  icons.forEach(({ type, icon }) => {
    it(`draws the type ${type} with its icon, hidden from screen readers`, () => {
      const element: HTMLElement = render({ type, title: 'saved' });

      expect(element.querySelector(`.snackbar--${type}`)).not.toBeNull();
      expect(textOf(element, '.icon')).toBe(icon);
      expect(element.querySelector('.icon')!.getAttribute('aria-hidden')).toBe('true');
    });
  });

  it('translates the title and the description, and follows a language switch', () => {
    const element: HTMLElement = render({ type: 'error', title: 'saved', description: 'details' });

    expect(textOf(element, '.title')).toBe('Zapisano');
    expect(textOf(element, '.description')).toBe('Szczegóły');

    TestBed.inject(TranslateService).use('en');
    fixture.detectChanges();

    expect(textOf(element, '.title')).toBe('Saved');
    expect(textOf(element, '.description')).toBe('Details');
  });

  it('shows a text that is not a key as it is', () => {
    expect(textOf(render({ type: 'warning', title: 'Uzupełnij: Klasa' }), '.title')).toBe('Uzupełnij: Klasa');
  });

  it('draws no description when there is none', () => {
    expect(render({ type: 'success', title: 'saved' }).querySelector('.description')).toBeNull();
  });

  it('has one button, named in the current language, which closes the message', () => {
    const buttons: NodeListOf<HTMLButtonElement> = render({ type: 'success', title: 'saved' }).querySelectorAll(
      'button'
    );

    expect(buttons.length).toBe(1);
    expect(buttons[0].getAttribute('aria-label')).toBe('Zamknij');
    expect(buttons[0].querySelector('mat-icon')!.getAttribute('aria-hidden')).toBe('true');

    buttons[0].click();

    expect(snackBarRef.dismiss).toHaveBeenCalledTimes(1);
  });
});
