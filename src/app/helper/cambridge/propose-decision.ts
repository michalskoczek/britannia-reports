import { resultOfExam } from '../../shared/exams';

/**
 * The lower bound of each decision band (FR-027), highest first, in the order of `resultOfExam`.
 * A score on a boundary belongs to the higher band.
 */
const DECISION_BANDS: readonly { from: number; decision: string }[] = [
  { from: 90, decision: resultOfExam[0] },
  { from: 80, decision: resultOfExam[1] },
  { from: 70, decision: resultOfExam[2] },
  { from: 60, decision: resultOfExam[3] },
  { from: 0, decision: resultOfExam[4] },
];

/**
 * The decision a mock-exam score proposes: one of the five `resultOfExam` texts, or `null` when the
 * score is empty, not a number, or outside 0–100.
 *
 * Takes a string too, because the CSV import (S-15) reads scores as text. An empty string is "no
 * score", never 0: an unscored part must not be told to keep working.
 */
export const proposeDecision = (score: number | string | null | undefined): string | null => {
  if (score === null || score === undefined) {
    return null;
  }

  if (typeof score === 'string' && score.trim() === '') {
    return null;
  }

  const value: number = typeof score === 'number' ? score : Number(score);

  if (!Number.isFinite(value) || value < 0 || value > 100) {
    return null;
  }

  return DECISION_BANDS.find((band: { from: number }) => value >= band.from)?.decision ?? null;
};
