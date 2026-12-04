import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { User } from '@angular/fire/auth';
import { Subject } from 'rxjs';
import { AllowlistEntry } from '../model/auth.interface';
import { AllowlistGateway } from './allowlist.gateway';
import { AuthGateway } from './auth.gateway';
import { SessionService } from './session.service';

/**
 * With the emulator suite deferred to S-02/S-03, this spec is the gate's
 * primary automated barrier. It drives the state machine through both gateways
 * as fakes — which is the whole reason those gateways exist.
 *
 * The service is constructed inside each test rather than in `beforeEach`:
 * `toSignal` subscribes on construction, and the first auth emission resolves
 * through a promise. Built outside the `fakeAsync` zone, that microtask belongs
 * to the root zone and `tick()` never flushes it.
 */
describe('SessionService', () => {
  const allowlistedUser = { uid: 'firebase-uid-anna', email: 'anna.kowalska@britannia.pl' } as User;
  const email: string = allowlistedUser.email!;
  const uid: string = allowlistedUser.uid;

  let authGateway: {
    user$: Subject<User | null>;
    signInWithGoogle: jasmine.Spy;
    signOut: jasmine.Spy;
  };
  let allowlistGateway: { lookup: jasmine.Spy };

  const createService = (): SessionService => TestBed.inject(SessionService);

  beforeEach(() => {
    authGateway = {
      user$: new Subject<User | null>(),
      signInWithGoogle: jasmine.createSpy('signInWithGoogle').and.resolveTo(),
      // A plain Subject, not a BehaviorSubject: the real `authState` emits
      // nothing until Firebase has restored (or failed to restore) a session,
      // and that gap is the whole reason the service starts out resolving.
      //
      // The real sign-out ends the session, so the fake must push the stream
      // back to null — the denial cases depend on that follow-up emission.
      signOut: jasmine.createSpy('signOut').and.callFake(async () => {
        authGateway.user$.next(null);
      }),
    };

    allowlistGateway = {
      lookup: jasmine.createSpy('lookup').and.resolveTo(null),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthGateway, useValue: authGateway },
        { provide: AllowlistGateway, useValue: allowlistGateway },
      ],
    });
  });

  it('starts out resolving, before the first auth emission arrives', () => {
    const service: SessionService = createService();

    expect(service.state()).toEqual({ status: 'resolving' });
  });

  it('resolves to anonymous when nobody is signed in', fakeAsync(() => {
    const service: SessionService = createService();

    authGateway.user$.next(null);
    tick();

    expect(service.state()).toEqual({ status: 'anonymous' });
    expect(allowlistGateway.lookup).not.toHaveBeenCalled();
  }));

  it('goes back to resolving while the allowlist lookup is in flight', fakeAsync(() => {
    allowlistGateway.lookup.and.resolveTo({ role: 'teacher' });

    const service: SessionService = createService();

    authGateway.user$.next(null);
    tick();
    expect(service.state()).toEqual({ status: 'anonymous' });

    authGateway.user$.next(allowlistedUser);

    // A guard consulted here must not be told "anonymous" — the lookup has not
    // answered yet, and a stale answer sends the user back to the sign-in
    // screen with nothing left to bring them off it.
    expect(service.state()).toEqual({ status: 'resolving' });

    tick();
    expect(service.state().status).toBe('authorized');
  }));

  it('resolves to authorized, carrying the uid, the email and the role, for an allowlisted account', fakeAsync(() => {
    const entry: AllowlistEntry = { role: 'director' };
    allowlistGateway.lookup.and.resolveTo(entry);

    const service: SessionService = createService();

    authGateway.user$.next(allowlistedUser);
    tick();

    expect(allowlistGateway.lookup).toHaveBeenCalledWith(email);
    expect(service.state()).toEqual({ status: 'authorized', uid, email, role: 'director' });
  }));

  /**
   * The `uid` is what `firestore.rules` compares against and what addresses
   * every `users/{uid}/...` document, while the allowlist lookup that authorizes
   * the session is keyed on the email. Nothing but this assertion proves the two
   * did not get crossed — a `uid` sourced from the wrong place still type-checks,
   * and the failure surfaces as `permission-denied` on an unrelated screen.
   */
  it('takes the uid from the auth emission, not from anything the allowlist returned', fakeAsync(() => {
    allowlistGateway.lookup.and.resolveTo({ role: 'teacher' });

    const service: SessionService = createService();
    const otherUser = { uid: 'firebase-uid-tomasz', email: 'tomasz.lis@britannia.pl' } as User;

    authGateway.user$.next(otherUser);
    tick();

    const state = service.state();

    expect(state.status).toBe('authorized');
    expect(state.status === 'authorized' && state.uid).toBe('firebase-uid-tomasz');
  }));

  it('denies and signs out an account that is not on the allowlist', fakeAsync(() => {
    allowlistGateway.lookup.and.resolveTo(null);

    const service: SessionService = createService();

    authGateway.user$.next(allowlistedUser);
    tick();

    expect(authGateway.signOut).toHaveBeenCalled();
    expect(service.state()).toEqual({ status: 'denied', reason: 'not-allowlisted', email });
  }));

  it('denies without an address when the account carries no email', fakeAsync(() => {
    const service: SessionService = createService();

    authGateway.user$.next({ uid: 'firebase-uid-no-email', email: null } as User);
    tick();

    expect(allowlistGateway.lookup).not.toHaveBeenCalled();
    expect(service.state()).toEqual({ status: 'denied', reason: 'not-allowlisted' });
  }));

  it('denies with the technical reason when the lookup itself fails', fakeAsync(() => {
    spyOn(console, 'error');
    allowlistGateway.lookup.and.rejectWith(new Error('permission-denied'));

    const service: SessionService = createService();

    authGateway.user$.next(allowlistedUser);
    tick();

    expect(authGateway.signOut).toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
    // A failed lookup says nothing about the account, so no address is named.
    expect(service.state()).toEqual({ status: 'denied', reason: 'lookup-failed' });
  }));

  it('keeps the denial reason through the sign-out it triggers', fakeAsync(() => {
    allowlistGateway.lookup.and.resolveTo(null);

    const service: SessionService = createService();

    authGateway.user$.next(allowlistedUser);
    tick();
    // The forced sign-out pushes the auth stream back to null; without a
    // separate denial signal the state would collapse to plain anonymous here.
    tick();

    expect(service.state()).toEqual({ status: 'denied', reason: 'not-allowlisted', email });
  }));

  it('does not finish signing out until the state stops saying authorized', fakeAsync(() => {
    allowlistGateway.lookup.and.resolveTo({ role: 'teacher' });
    // Firebase resolves its own promise without waiting for the auth stream,
    // so this fake deliberately does not push the follow-up emission.
    authGateway.signOut.and.resolveTo();

    const service: SessionService = createService();

    authGateway.user$.next(allowlistedUser);
    tick();
    expect(service.state().status).toBe('authorized');

    let finished = false;
    void service.signOut().then(() => (finished = true));
    tick();

    // Navigating here would hand signInGuard a stale "authorized" and bounce
    // the user back into the shell they are leaving.
    expect(finished).toBeFalse();

    authGateway.user$.next(null);
    tick();

    expect(finished).toBeTrue();
    expect(service.state()).toEqual({ status: 'anonymous' });
  }));

  it('clears the denial reason when a new sign-in attempt starts', fakeAsync(() => {
    allowlistGateway.lookup.and.resolveTo(null);

    const service: SessionService = createService();

    authGateway.user$.next(allowlistedUser);
    tick();

    let finished = false;
    void service.signIn().then(() => (finished = true));
    tick();

    expect(authGateway.signInWithGoogle).toHaveBeenCalled();
    expect(service.state()).toEqual({ status: 'anonymous' });

    // Settle the attempt before the test ends. Left pending, the promise is
    // rejected by TestBed teardown — `firstValueFrom` over a stream that
    // completes without emitting throws `EmptyError` — and the unhandled
    // rejection prints on an otherwise green run.
    allowlistGateway.lookup.and.resolveTo({ role: 'teacher' });
    authGateway.user$.next(allowlistedUser);
    tick();

    expect(finished).toBeTrue();
  }));

  it('clears the denial reason on an explicit sign-out', fakeAsync(() => {
    spyOn(console, 'error');
    allowlistGateway.lookup.and.rejectWith(new Error('offline'));

    const service: SessionService = createService();

    authGateway.user$.next(allowlistedUser);
    tick();

    void service.signOut();
    tick();

    expect(service.state()).toEqual({ status: 'anonymous' });
  }));
  /**
   * Settles a pending `signIn()` so its `firstValueFrom` does not reject during
   * TestBed teardown — see the note in 'clears the denial reason when a new
   * sign-in attempt starts'.
   */
  const settleSignIn = (): void => {
    allowlistGateway.lookup.and.resolveTo({ role: 'teacher' });
    authGateway.user$.next(allowlistedUser);
    tick();
  };

  it('asks Google for the account chooser on the sign-in after a not-allowlisted refusal', fakeAsync(() => {
    allowlistGateway.lookup.and.resolveTo(null);

    const service: SessionService = createService();

    authGateway.user$.next(allowlistedUser);
    tick();
    expect(service.state().status).toBe('denied');

    void service.signIn();
    tick();

    // Read before the denial is cleared: had `signIn()` cleared it first, this
    // would always be false and Google would re-pick the refused account.
    expect(authGateway.signInWithGoogle).toHaveBeenCalledOnceWith({ selectAccount: true });

    settleSignIn();
  }));

  it('keeps a not-allowlisted refusal when the chooser is closed, so the next attempt asks again', fakeAsync(() => {
    allowlistGateway.lookup.and.resolveTo(null);

    const service: SessionService = createService();

    authGateway.user$.next(allowlistedUser);
    tick();

    const closed = Object.assign(new Error('closed'), { code: 'auth/popup-closed-by-user' });
    authGateway.signInWithGoogle.and.rejectWith(closed);

    let rejected: unknown;
    service.signIn().catch((error: unknown) => (rejected = error));
    tick();

    // Closing the popup changes no account: the screen keeps naming the
    // address, and Google is not left to re-pick the refused one.
    expect(rejected).toBe(closed);
    expect(service.state()).toEqual({ status: 'denied', reason: 'not-allowlisted', email });

    authGateway.signInWithGoogle.calls.reset();
    authGateway.signInWithGoogle.and.resolveTo();
    void service.signIn();
    tick();

    expect(authGateway.signInWithGoogle).toHaveBeenCalledOnceWith({ selectAccount: true });

    settleSignIn();
  }));

  it('does not ask for the account chooser on a first sign-in', fakeAsync(() => {
    const service: SessionService = createService();

    authGateway.user$.next(null);
    tick();

    void service.signIn();
    tick();

    expect(authGateway.signInWithGoogle).toHaveBeenCalledOnceWith({ selectAccount: false });

    settleSignIn();
  }));

  it('does not ask for the account chooser after a lookup failure', fakeAsync(() => {
    spyOn(console, 'error');
    allowlistGateway.lookup.and.rejectWith(new Error('offline'));

    const service: SessionService = createService();

    authGateway.user$.next(allowlistedUser);
    tick();
    expect(service.state()).toEqual({ status: 'denied', reason: 'lookup-failed' });

    void service.signIn();
    tick();

    // The account was never judged, so retrying with it is the right move.
    expect(authGateway.signInWithGoogle).toHaveBeenCalledOnceWith({ selectAccount: false });

    settleSignIn();
  }));
});
