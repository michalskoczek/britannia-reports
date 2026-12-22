import { Component, signal, WritableSignal, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter, Router } from '@angular/router';
import { SessionService } from '../../../../auth/session.service';
import { SessionState } from '../../../../model/auth.interface';
import { UnsavedReportService } from '../../../../shell/unsaved-report.service';
import { LanguageService } from '../../../services/language.service';
import { LayoutService } from '../../../services/layout.service';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { HeaderComponent } from './header.component';

@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
class BlankComponent {}

/** Labels are asserted as translate keys: `translateTestingProviders` loads no bundle. */
describe('HeaderComponent', () => {
  const signedIn: SessionState = {
    status: 'authorized',
    uid: 'uid-anna',
    email: 'anna.nowak@britannia.pl',
    role: 'teacher',
  };

  let state: WritableSignal<SessionState>;
  let isDesktop: WritableSignal<boolean>;
  let signOut: jasmine.Spy;
  let confirmLeave: jasmine.Spy;
  let release: jasmine.Spy;
  let router: Router;
  let fixture: ComponentFixture<HeaderComponent>;

  const element = (): HTMLElement => fixture.nativeElement;
  const links = (): HTMLAnchorElement[] => Array.from(element().querySelectorAll('nav a'));
  const accountButton = (): HTMLButtonElement | null => element().querySelector('button[aria-label="header.account"]');
  const sheet = (): HTMLElement | null => document.querySelector('app-account-sheet');

  /** Both menus render into the overlay container, outside the fixture. */
  const overlayButton = (label: string): HTMLButtonElement =>
    Array.from(document.querySelectorAll<HTMLButtonElement>('.cdk-overlay-container button')).find(
      (button: HTMLButtonElement) => button.textContent!.includes(label)
    )!;

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const openAccount = async (): Promise<void> => {
    accountButton()!.click();
    await settle();
  };

  beforeEach(async () => {
    state = signal<SessionState>(signedIn);
    isDesktop = signal(true);
    signOut = jasmine.createSpy('signOut').and.resolveTo();
    confirmLeave = jasmine.createSpy('confirmLeave').and.resolveTo(true);
    release = jasmine.createSpy('release');

    TestBed.configureTestingModule({
      imports: [HeaderComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideRouter([{ path: '**', component: BlankComponent }]),
        { provide: SessionService, useValue: { state, signOut } },
        { provide: LayoutService, useValue: { isDesktop, isPhone: signal(false) } },
        { provide: UnsavedReportService, useValue: { confirmLeave, release } },
      ],
    });

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(HeaderComponent);
    await settle();
  });

  describe('signed in', () => {
    it('links to the three sections and marks only the current one', async () => {
      await router.navigateByUrl('/templates');
      await settle();

      expect(links().map((link: HTMLAnchorElement) => link.getAttribute('href'))).toEqual([
        '/',
        '/students',
        '/templates',
      ]);
      expect(links().map((link: HTMLAnchorElement) => link.getAttribute('aria-current'))).toEqual([null, null, 'page']);
    });

    it('shows the initials on the account button', () => {
      expect(accountButton()!.textContent).toContain('AN');
    });

    it('has the language switch in the bar on desktop only', async () => {
      expect(element().querySelector('app-language-switch')).not.toBeNull();

      isDesktop.set(false);
      await settle();

      expect(element().querySelector('app-language-switch')).toBeNull();
      expect(links().length).toBe(3);
    });
  });

  it('shows only the language switch when signed out', async () => {
    for (const desktop of [true, false]) {
      isDesktop.set(desktop);
      state.set({ status: 'anonymous' });
      await settle();

      expect(links()).toEqual([]);
      expect(accountButton()).toBeNull();
      expect(element().querySelector('app-language-switch')).not.toBeNull();
    }
  });

  it('switches the language both ways', async () => {
    const language: LanguageService = TestBed.inject(LanguageService);
    const radios: HTMLInputElement[] = Array.from(element().querySelectorAll('input[type="radio"]'));

    expect(radios.map((radio: HTMLInputElement) => radio.checked)).toEqual([true, false]);

    radios[1].click();
    await settle();

    expect(language.current()).toBe('en');
    expect(radios.map((radio: HTMLInputElement) => radio.checked)).toEqual([false, true]);

    radios[0].click();
    await settle();

    expect(language.current()).toBe('pl');
  });

  describe('signing out', () => {
    it('works from the desktop menu, which shows the address', async () => {
      await openAccount();

      expect(sheet()).toBeNull();
      expect(document.querySelector('.mat-mdc-menu-panel')!.textContent).toContain('anna.nowak@britannia.pl');

      overlayButton('auth.signOut').click();
      await settle();

      expect(signOut).toHaveBeenCalledTimes(1);
      expect(router.url).toBe('/sign-in');
    });

    it('works from the sheet, which shows the address and the language', async () => {
      isDesktop.set(false);
      await settle();
      await openAccount();

      expect(sheet()!.textContent).toContain('anna.nowak@britannia.pl');
      expect(sheet()!.querySelector('app-language-switch')).not.toBeNull();

      overlayButton('auth.signOut').click();
      await settle();

      expect(signOut).toHaveBeenCalledTimes(1);
      expect(router.url).toBe('/sign-in');
    });

    it('does not happen when the sheet is only closed', async () => {
      isDesktop.set(false);
      await settle();
      await openAccount();

      document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click();
      await settle();

      expect(sheet()).toBeNull();
      expect(signOut).not.toHaveBeenCalled();
    });

    it('asks about an unsaved report first', async () => {
      await openAccount();
      overlayButton('auth.signOut').click();
      await settle();

      expect(confirmLeave).toHaveBeenCalledBefore(signOut);
      expect(signOut).toHaveBeenCalledBefore(release);
    });

    it('does not happen when the teacher stays on the report', async () => {
      confirmLeave.and.resolveTo(false);

      await openAccount();
      overlayButton('auth.signOut').click();
      await settle();

      expect(signOut).not.toHaveBeenCalled();
      expect(router.url).toBe('/');
    });

    it('leaves the app even when it fails', async () => {
      spyOn(console, 'error');
      signOut.and.rejectWith(new Error('offline'));

      await openAccount();
      overlayButton('auth.signOut').click();
      await settle();

      expect(router.url).toBe('/sign-in');
    });

    it('keeps the report unsaved when the session did not go', async () => {
      spyOn(console, 'error');
      signOut.and.rejectWith(new Error('offline'));

      await openAccount();
      overlayButton('auth.signOut').click();
      await settle();

      expect(release).not.toHaveBeenCalled();
    });
  });
});
