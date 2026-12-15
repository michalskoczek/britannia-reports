/** The plural form a count takes in Polish: 1 raport, 2–4 raporty (but 12–14 raportów), else raportów. */
export type PluralForm = 'one' | 'few' | 'many';

/**
 * The Polish plural form of `count`, as the suffix of a translate key (`….one`, `….few`, `….many`).
 * English has the same keys and needs only two of the forms.
 */
export const pluralForm = (count: number): PluralForm => {
  if (count === 1) {
    return 'one';
  }

  const lastDigit: number = count % 10;
  const lastTwoDigits: number = count % 100;

  return lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14) ? 'few' : 'many';
};
