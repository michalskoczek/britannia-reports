/**
 * `firebase` 12.19 names `Temporal.Instant` in its Firestore types, but TypeScript 5.9 ships no
 * `Temporal` library, so every type check fails without this declaration. It is minimal:
 * the app does not use Temporal. Delete this file once TypeScript provides the type itself.
 */
declare namespace Temporal {
  interface Instant {
    readonly epochNanoseconds: bigint;
  }
}
