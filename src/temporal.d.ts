/**
 * `firebase` 12.19 names `Temporal.Instant` in its Firestore types, but TypeScript 5.9 ships no
 * `Temporal` library, so every type check fails without this declaration. It only names the type;
 * the app does not use Temporal. Delete this file once TypeScript provides the type itself.
 */
declare namespace Temporal {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Instant {}
}
