# Local check in the built-in browser

How to open the app with a signed-in test teacher in the Claude desktop browser pane. Used by the
browser step of `/task`. Everything here runs on local emulators with a made-up account.

## Start

1. `preview_start` with `emulators`, then with `start` (both in `.claude/launch.json`). These
   emulators start empty and save nothing, so a fresh worktree needs no `.emulator-data/` and a
   developer's own seed is not touched. They need a JDK and `firebase-tools`.
2. If port 4200, 8080, 9099 or 4000 is taken, another session or terminal is using it. When you
   work beside another session, wait for the lock (`.claude/commands/orchestrate.md`, "Two slices
   side by side"); otherwise say so and ask. Never stop a process you did not start.
3. Open `http://localhost:4200` and wait for the sign-in screen.

## Sign in

The "Sign in with Google" button does not work in the pane: the popup loses its link to the app
(`auth/popup-blocked`, "No matching frame"). This is a limit of the pane, not a bug. Run this with
`javascript_tool` on the app's tab, then reload the page. It seeds the allowlist and stores a
session for the test teacher.

```js
const email = 'pane.teacher@britannia.example';
const src = await Promise.all([...document.scripts].map(s => s.src).filter(Boolean).map(u => fetch(u).then(r => r.text())));
const apiKey = src.join('').match(/apiKey:\s*["']([^"']+)/)[1];
const post = (url, method, headers, body) => fetch(url, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
const seed = await post(`http://localhost:8080/v1/projects/britannia-reports/databases/(default)/documents/allowedUsers/${encodeURIComponent(email)}`, 'PATCH', { Authorization: 'Bearer owner' }, { fields: { role: { stringValue: 'teacher' } } });
const idToken = encodeURIComponent(JSON.stringify({ sub: email, email, email_verified: true }));
const res = await (await post(`http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${apiKey}`, 'POST', {}, { postBody: `id_token=${idToken}&providerId=google.com`, requestUri: location.origin, returnSecureToken: true, returnIdpCredential: true })).json();
const now = String(Date.now());
const value = { uid: res.localId, email, emailVerified: true, isAnonymous: false, providerData: [{ providerId: 'google.com', uid: email, displayName: null, email, phoneNumber: null, photoURL: null }], stsTokenManager: { refreshToken: res.refreshToken, accessToken: res.idToken, expirationTime: Date.now() + 3600000 }, createdAt: now, lastLoginAt: now, apiKey, appName: '[DEFAULT]' };
const db = await new Promise((ok, no) => { const r = indexedDB.open('firebaseLocalStorageDb'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
await new Promise((ok, no) => { const t = db.transaction('firebaseLocalStorage', 'readwrite'); t.objectStore('firebaseLocalStorage').put({ fbase_key: `firebase:authUser:${apiKey}:[DEFAULT]`, value }); t.oncomplete = ok; t.onerror = () => no(t.error); });
db.close();
({ allowlist: seed.status, signedIn: !!res.localId, error: res.error?.message })
```

Expected result: `allowlist: 200`, `signedIn: true`. After the reload the report tabs are visible.

## Check

- Every acceptance criterion that is visible on screen, by using the app, not by reading the code.
- Three widths with `resize_window`: 390, 820 and 1280 px. Reset with preset `desktop` afterwards.
- Polish and English.
- Console errors. Ignore `auth/popup-blocked` from the sign-in button.

Report in words, without screenshots. For each problem: what you did, what you expected, what
happened, at which width and language, and the console error if there is one. If everything works,
one line is enough. Name every criterion you could not check and why.

## Limits

- App Check is skipped on emulators. Sign-in and saving on staging are checked after the merge.
- PDF layout is checked with `docs/pdf-fidelity-check.md`, not here.

## Stop

Stop both servers with `preview_stop`.
