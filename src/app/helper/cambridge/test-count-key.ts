/**
 * The translate key a skill card's test count reads with (`{{count}}`), by the Polish plural rule:
 * 1 test, 2–4 testy (but 12–14 testów), every other count testów, none "brak testów". English has
 * the same keys and needs only two of the forms.
 */
export const testCountKey = (count: number): string => {
  if (count <= 0) {
    return 'cambridgeForm.testCount.none';
  }

  if (count === 1) {
    return 'cambridgeForm.testCount.one';
  }

  const lastDigit: number = count % 10;
  const lastTwoDigits: number = count % 100;

  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) {
    return 'cambridgeForm.testCount.few';
  }

  return 'cambridgeForm.testCount.many';
};
