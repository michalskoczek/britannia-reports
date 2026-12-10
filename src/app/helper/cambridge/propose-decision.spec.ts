import { resultOfExam } from '../../shared/exams';
import { proposeDecision } from './propose-decision';

describe('proposeDecision', () => {
  const BRAVO = 'Brawo! Możesz śmiało zdawać!';
  const THUMB_UP = 'Kciuk w górę! Powinno Ci dobrze pójść!';
  const ON_TRACK = 'Jesteś na dobrej drodze!';
  const ALMOST = 'Już niewiele Ci brakuje!';
  const KEEP_WORKING = 'Jeszcze warto trochę popracować.';

  const cases: [number, string][] = [
    [0, KEEP_WORKING],
    [59, KEEP_WORKING],
    [59.9, KEEP_WORKING],
    [60, ALMOST],
    [69, ALMOST],
    [70, ON_TRACK],
    [79, ON_TRACK],
    [80, THUMB_UP],
    [89, THUMB_UP],
    [90, BRAVO],
    [100, BRAVO],
  ];

  cases.forEach(([score, decision]: [number, string]) => {
    it(`proposes "${decision}" for ${score}`, () => {
      expect(proposeDecision(score)).toBe(decision);
    });
  });

  it('reads a numeric string as its number', () => {
    expect(proposeDecision('85')).toBe(THUMB_UP);
  });

  it('proposes nothing for an empty, missing or non-numeric score', () => {
    expect(proposeDecision('')).toBeNull();
    expect(proposeDecision('  ')).toBeNull();
    expect(proposeDecision(null)).toBeNull();
    expect(proposeDecision(undefined)).toBeNull();
    expect(proposeDecision('abc')).toBeNull();
  });

  it('proposes nothing for a score outside 0–100', () => {
    expect(proposeDecision(-1)).toBeNull();
    expect(proposeDecision(101)).toBeNull();
  });

  it('returns only texts the app already uses', () => {
    [0, 60, 70, 80, 90].forEach((score: number) => {
      expect(resultOfExam).withContext(`${score}`).toContain(proposeDecision(score) as string);
    });
  });
});
