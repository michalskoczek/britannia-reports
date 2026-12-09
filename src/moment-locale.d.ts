/**
 * `moment` ships no type declarations for its locale files. TypeScript 6 checks side-effect
 * imports by default, so `import 'moment/locale/pl'` in `app.config.ts` fails without this line.
 */
declare module 'moment/locale/pl';
