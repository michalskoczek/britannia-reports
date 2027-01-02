import { pluralForm } from '../plural-form';

/**
 * The translate key a skill card's test count reads with (`{{count}}`): none "brak testów", every
 * other count by the Polish plural rule (`pluralForm`). English has the same keys.
 */
export const testCountKey = (count: number): string =>
  `cambridgeForm.testCount.${count <= 0 ? 'none' : pluralForm(count)}`;
