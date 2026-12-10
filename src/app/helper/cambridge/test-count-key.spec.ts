import { testCountKey } from './test-count-key';

describe('testCountKey', () => {
  const cases: [number, string][] = [
    [0, 'cambridgeForm.testCount.none'],
    [1, 'cambridgeForm.testCount.one'],
    [2, 'cambridgeForm.testCount.few'],
    [4, 'cambridgeForm.testCount.few'],
    [5, 'cambridgeForm.testCount.many'],
    [12, 'cambridgeForm.testCount.many'],
    [22, 'cambridgeForm.testCount.few'],
    [25, 'cambridgeForm.testCount.many'],
  ];

  cases.forEach(([count, key]: [number, string]) => {
    it(`picks ${key} for ${count}`, () => {
      expect(testCountKey(count)).toBe(key);
    });
  });
});
