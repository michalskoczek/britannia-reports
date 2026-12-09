import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { provideRouter, Router } from '@angular/router';
import { SessionState } from '../../model/auth.interface';
import { translateTestingProviders } from '../../shared/testing/translate-testing';
import { SessionService } from '../session.service';
import { SignInComponent } from './sign-in.component';

describe('SignInComponent', () => {
  let state: WritableSignal<SessionState>;
  let signIn: jasmine.Spy;
  let navigate: jasmine.Spy;
  let fixture: ComponentFixture<SignInComponent>;

  // The test translate service has no loader, so `translate` renders each key as itself and a
  // key's appearance in the DOM is what these assertions check.
  const notices = (): HTMLElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('[role="alert"]'));

  const noticeBodies = (): string[] =>
    notices().map((notice) => notice.querySelector('.sign-in-notice-body')!.textContent!.trim());

  const button = (): HTMLButtonElement => fixture.nativeElement.querySelector('button');

  // Material projects a `mat-icon` outside the label span, so this reads the label alone.
  const buttonLabel = (): string => button().querySelector('.mdc-button__label')!.textContent!.trim();

  const pressAndSettle = async (): Promise<void> => {
    button().click();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    state = signal<SessionState>({ status: 'anonymous' });
    signIn = jasmine.createSpy('signIn').and.resolveTo();

    await TestBed.configureTestingModule({
      imports: [SignInComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideRouter([]),
        { provide: SessionService, useValue: { state, signIn } },
      ],
    }).compileComponents();

    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

    fixture = TestBed.createComponent(SignInComponent);
    fixture.detectChanges();
  });

  it('shows no box and the plain label to an anonymous visitor', () => {
    expect(notices()).toEqual([]);
    expect(buttonLabel()).toBe('auth.signInWithGoogle');
  });

  it('starts a sign-in when the button is pressed', () => {
    button().click();

    expect(signIn).toHaveBeenCalled();
  });

  it('leaves the sign-in route once the sign-in completes', async () => {
    button().click();
    await fixture.whenStable();

    // Guards only run on activation, so without this navigation a successful
    // sign-in leaves the user sitting on the sign-in screen.
    expect(navigate).toHaveBeenCalledWith(['/']);
  });

  it('stays put when the sign-in never completes', async () => {
    signIn.and.rejectWith({ code: 'auth/popup-blocked' });
    spyOn(console, 'error');

    button().click();
    await fixture.whenStable();

    expect(navigate).not.toHaveBeenCalled();
  });

  it('shows a busy, disabled button while the attempt is in flight', () => {
    signIn.and.returnValue(new Promise<void>(() => undefined));

    button().click();
    fixture.detectChanges();

    expect(buttonLabel()).toBe('auth.connecting');
    expect(button().disabled).toBeTrue();
    expect(button().querySelector('mat-progress-spinner')).not.toBeNull();
  });

  it('names the refused address in the no-access box and keeps the label', () => {
    state.set({ status: 'denied', reason: 'not-allowlisted', email: 'jan@example.com' });
    fixture.detectChanges();

    expect(notices().length).toBe(1);
    expect(notices()[0].classList).toContain('sign-in-notice--denied');
    expect(notices()[0].textContent).toContain('auth.noAccessTitle');
    expect(noticeBodies()).toEqual(['auth.noAccessWithEmail']);
    expect(buttonLabel()).toBe('auth.signInWithGoogle');
  });

  it('falls back to the generic no-access text when no address is known', () => {
    state.set({ status: 'denied', reason: 'not-allowlisted' });
    fixture.detectChanges();

    expect(noticeBodies()).toEqual(['auth.noAccess']);
  });

  it('shows the retry box, not the no-access box, when the lookup itself failed', () => {
    state.set({ status: 'denied', reason: 'lookup-failed' });
    fixture.detectChanges();

    expect(notices().length).toBe(1);
    expect(notices()[0].classList).toContain('sign-in-notice--failed');
    expect(notices()[0].textContent).toContain('auth.verificationFailedTitle');
    expect(noticeBodies()).toEqual(['auth.verificationFailed']);
    expect(buttonLabel()).toBe('auth.tryAgain');
  });

  it('shows the retry box with the blocked-popup message when the popup never opened', async () => {
    signIn.and.rejectWith({ code: 'auth/popup-blocked' });
    spyOn(console, 'error');

    await pressAndSettle();

    expect(notices()[0].classList).toContain('sign-in-notice--failed');
    expect(notices()[0].textContent).toContain('auth.popupBlockedTitle');
    expect(noticeBodies()).toEqual(['auth.popupBlocked']);
    expect(buttonLabel()).toBe('auth.tryAgain');
  });

  it('never shows the two boxes together', async () => {
    state.set({ status: 'denied', reason: 'not-allowlisted', email: 'jan@example.com' });
    signIn.and.rejectWith({ code: 'auth/popup-blocked' });
    spyOn(console, 'error');

    await pressAndSettle();

    // The failed attempt is the newer news, so it replaces the denial.
    expect(notices().length).toBe(1);
    expect(noticeBodies()).toEqual(['auth.popupBlocked']);
  });

  it('does not blame the pop-up blocker for a configuration failure', async () => {
    // `auth/unauthorized-domain` is the likeliest failure on a first deploy.
    // Reported as "allow pop-ups", it sends whoever debugs it the wrong way.
    signIn.and.rejectWith({ code: 'auth/unauthorized-domain' });
    spyOn(console, 'error');

    await pressAndSettle();

    expect(noticeBodies()).toEqual(['auth.verificationFailed']);
  });

  it('stays silent when the user simply closes the popup', async () => {
    signIn.and.rejectWith({ code: 'auth/popup-closed-by-user' });

    await pressAndSettle();

    expect(notices()).toEqual([]);
    expect(buttonLabel()).toBe('auth.signInWithGoogle');
  });
});
