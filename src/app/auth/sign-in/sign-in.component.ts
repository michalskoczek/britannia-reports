import { Component, computed, inject, signal, Signal, WritableSignal, ChangeDetectionStrategy } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { SessionService } from '../session.service';
import { SessionState } from '../../model/auth.interface';

/**
 * Firebase reports a dismissed popup the same way it reports a failure. Closing
 * the chooser on purpose is not an error worth a message.
 */
const CANCELLED_BY_USER: readonly string[] = [
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/user-cancelled',
];

/**
 * The only codes that actually mean the browser refused to open the window.
 *
 * Everything else that is not a cancellation — `auth/unauthorized-domain` on a
 * fresh deploy, a network failure, an App Check refusal, a malformed key — is a
 * configuration or connectivity problem, and telling the user to allow pop-ups
 * sends whoever debugs it in the wrong direction.
 */
const POPUP_BLOCKED: readonly string[] = ['auth/popup-blocked', 'auth/popup-blocked-by-browser'];

/**
 * What the state box says. `denied` is the allowlist refusing the account —
 * switch accounts; `failed` is anything the teacher can simply retry.
 */
export type SignInNotice =
  | { kind: 'denied'; email: string | null }
  | { kind: 'failed'; titleKey: string; bodyKey: string };

/** The bodies a failed attempt can show. */
type FailureKey = 'auth.popupBlocked' | 'auth.verificationFailed';

/** Each retryable failure body has its own title, so the box headline matches what went wrong. */
const FAILURE_TITLES: Readonly<Record<FailureKey, string>> = {
  'auth.popupBlocked': 'auth.popupBlockedTitle',
  'auth.verificationFailed': 'auth.verificationFailedTitle',
};

@Component({
  selector: 'app-sign-in',
  templateUrl: './sign-in.component.html',
  styleUrl: './sign-in.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonComponent, TranslatePipe],
})
export class SignInComponent {
  private readonly session: SessionService = inject(SessionService);
  private readonly router: Router = inject(Router);

  /**
   * Why the last sign-in *attempt* failed, as a translate key, or `null`.
   *
   * Distinct from a session denial: that is the allowlist refusing an
   * established session, this is the sign-in never completing in the first place.
   */
  private readonly attemptFailure: WritableSignal<FailureKey | null> = signal(null);

  /**
   * The one state box the screen shows, or `null` for none.
   *
   * Computed here rather than branched in the template: narrowing a
   * discriminated union across `@if` blocks is exactly the kind of thing that
   * compiles today and stops compiling after someone adds a state. Folding both
   * sources into one value also means the two boxes cannot render together.
   *
   * A failure of the attempt just made wins over the session's denial — it is
   * the newer news, and the denial it replaces was cleared by that attempt.
   */
  protected readonly notice: Signal<SignInNotice | null> = computed(() => {
    const failureKey: FailureKey | null = this.attemptFailure();

    if (failureKey !== null) {
      return { kind: 'failed', titleKey: FAILURE_TITLES[failureKey], bodyKey: failureKey };
    }

    const state: SessionState = this.session.state();

    if (state.status !== 'denied') {
      return null;
    }

    return state.reason === 'not-allowlisted'
      ? { kind: 'denied', email: state.email ?? null }
      : {
          kind: 'failed',
          titleKey: 'auth.verificationFailedTitle',
          bodyKey: 'auth.verificationFailed',
        };
  });

  /**
   * After a refusal the label stays "Sign in with Google": the session asks
   * Google for the account chooser on that attempt, so the same button already
   * offers another account. Only a failure the teacher can retry says so.
   */
  protected readonly buttonKey: Signal<string> = computed(() => {
    if (this.pending()) {
      return 'auth.connecting';
    }

    return this.notice()?.kind === 'failed' ? 'auth.tryAgain' : 'auth.signInWithGoogle';
  });

  /**
   * True while an attempt is in flight.
   *
   * The chain behind the button — popup, allowlist round-trip, settle, navigate
   * — can take a visible moment, and without this the screen is indistinguishable
   * from idle, so the natural response is to click again and open a second popup.
   */
  protected readonly pending: WritableSignal<boolean> = signal(false);

  protected async signIn(): Promise<void> {
    this.attemptFailure.set(null);
    this.pending.set(true);

    try {
      await this.session.signIn();

      // Guards run on activation, not when the session changes — so signing in
      // while already on this route needs an explicit navigation. `authGuard`
      // then holds it until the allowlist lookup settles, and bounces straight
      // back here with a message if the account is refused.
      await this.router.navigate(['/']);
    } catch (error: unknown) {
      const code: string | undefined = (error as { code?: string })?.code;

      if (code !== undefined && CANCELLED_BY_USER.includes(code)) {
        return;
      }

      console.error('Google sign-in did not complete', error);

      this.attemptFailure.set(
        code !== undefined && POPUP_BLOCKED.includes(code) ? 'auth.popupBlocked' : 'auth.verificationFailed'
      );
    } finally {
      this.pending.set(false);
    }
  }
}
