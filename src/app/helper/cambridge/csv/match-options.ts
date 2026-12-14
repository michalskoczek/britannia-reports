import { ImportWarning } from '../../../model/cambridge-import.interface';
import { examsRecommendations, examsSelect, resultOfExam } from '../../../shared/exams';
import { classes, courses, teachers } from '../../../shared/select-values';
import { proposeDecision } from '../propose-decision';

/**
 * What one value of the file becomes in the form: the matched option, or `null` and a warning
 * carrying the file's text. An empty cell is `null` without a warning: an empty optional field
 * is normal in the export.
 */
export interface MatchResult<T> {
  value: T | null;
  warning?: ImportWarning;
}

/** The translate keys of the warnings, one per field of the file. */
export const WARNING_KEYS = {
  date: 'cambridgeGroup.warning.date',
  class: 'cambridgeGroup.warning.class',
  teacher: 'cambridgeGroup.warning.teacher',
  course: 'cambridgeGroup.warning.course',
  typeOfExam: 'cambridgeGroup.warning.typeOfExam',
  recommendation: 'cambridgeGroup.warning.recommendation',
  recommendedExam: 'cambridgeGroup.warning.recommendedExam',
  signature: 'cambridgeGroup.warning.signature',
  score: 'cambridgeGroup.warning.score',
  decision: 'cambridgeGroup.warning.decision',
} as const;

/**
 * The three recommendation radios and the sentence each prints, as the spreadsheet exports it.
 * The same sentences are the radio labels in `CambridgeReportComponent`, kept apart here so this
 * helper does not import an Angular component.
 */
const RECOMMENDATION_TEXTS: readonly { option: string; text: string }[] = [
  { option: '1', text: 'Rekomendacje egzaminacyjne zostaną przekazane po kolejnym próbnym teście Cambridge.' },
  {
    option: '2',
    text: 'Nie rekomenduję wzięcia udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.',
  },
  { option: '3', text: 'Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.' },
];

const CAMBRIDGE_PREFIX = /^cambridge\s+/;

/** Trimmed, lower case, single spaces: how two spellings of one option are compared. */
const simplify = (text: string): string => text.trim().toLowerCase().replace(/\s+/g, ' ');

/** Without the `Cambridge ` prefix, as the spreadsheet writes exam names. */
const withoutPrefix = (text: string): string => simplify(text).replace(CAMBRIDGE_PREFIX, '');

/** A recommended exam without prefix, bracketed abbreviation and final dot: `a2 key for schools`. */
const examCore = (text: string): string =>
  withoutPrefix(text)
    .replace(/\(.*?\)/g, '')
    .replace(/\.\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();

/** The part of a course after its last `/`: `English Amethysts 4 / A1.1` → `a1.1`. */
const courseSuffix = (course: string): string => simplify(course.slice(course.lastIndexOf('/') + 1));

const matched = <T>(value: T): MatchResult<T> => ({ value });

const unmatched = <T>(field: string, original: string): MatchResult<T> => ({
  value: null,
  warning: { field, original },
});

/** Runs `find` on a non-empty cell; an empty one is `null` without a warning. */
const matchCell = <T>(raw: string, field: string, find: (text: string) => T | undefined): MatchResult<T> => {
  const text: string = raw.trim();

  if (text === '') {
    return { value: null };
  }

  const value: T | undefined = find(text);

  return value === undefined ? unmatched<T>(field, text) : matched(value);
};

/** `YYYY-MM-DD` as a local date at midnight, so the PDF prints the day the file says. */
export const readDate = (raw: string): MatchResult<Date> =>
  matchCell(raw, WARNING_KEYS.date, (text: string) => {
    const parts: RegExpExecArray | null = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);

    if (!parts) {
      return undefined;
    }

    const [year, month, day] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
    const date = new Date(year, month - 1, day);

    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : undefined;
  });

/**
 * A class only when the value names one of the 13 classes whole (`Klasa 3 szkoły podstawowej`) or
 * by its label key. A bare `3b` fits a primary and a secondary class, so it is never guessed.
 */
export const matchClass = (raw: string): MatchResult<string> =>
  matchCell(
    raw,
    WARNING_KEYS.class,
    (text: string) =>
      classes.find(
        (item: { label: string; value: string }) =>
          simplify(item.value) === simplify(text) || simplify(item.label) === simplify(text)
      )?.value
  );

/**
 * A course by its full name or by the code after its last `/`, compared whole: `A1.1` is
 * `English Amethysts 4 / A1.1`, never `English Pearls 2 / Pre-A1.1`.
 */
export const matchCourse = (raw: string): MatchResult<string> =>
  matchCell(raw, WARNING_KEYS.course, (text: string) =>
    courses.find((course: string) => simplify(course) === simplify(text) || courseSuffix(course) === simplify(text))
  );

const findTeacher = (text: string): string | undefined =>
  teachers.find((teacher: string) => simplify(teacher) === simplify(text));

/** The file's one teacher as the multi-select's value: an array. */
export const matchTeacher = (raw: string): MatchResult<string[]> =>
  matchCell(raw, WARNING_KEYS.teacher, (text: string) => {
    const teacher: string | undefined = findTeacher(text);

    return teacher === undefined ? undefined : [teacher];
  });

/** The signature is one of the teachers. */
export const matchSignature = (raw: string): MatchResult<string> =>
  matchCell(raw, WARNING_KEYS.signature, findTeacher);

/** `STARTERS` → `Cambridge STARTERS`: compared without the prefix on both sides. */
export const matchExamType = (raw: string): MatchResult<string> =>
  matchCell(raw, WARNING_KEYS.typeOfExam, (text: string) =>
    examsSelect.find((exam: string) => withoutPrefix(exam) === withoutPrefix(text))
  );

/** The recommendation radio (`'1'`, `'2'`, `'3'`) whose sentence the file holds. */
export const matchRecommendation = (raw: string): MatchResult<string> =>
  matchCell(
    raw,
    WARNING_KEYS.recommendation,
    (text: string) =>
      RECOMMENDATION_TEXTS.find((item: { option: string; text: string }) => simplify(item.text) === simplify(text))
        ?.option
  );

/** `A2 Key for Schools` → `Cambridge A2 Key for Schools (KET).` */
export const matchRecommendedExam = (raw: string): MatchResult<string> =>
  matchCell(raw, WARNING_KEYS.recommendedExam, (text: string) =>
    examsRecommendations.find((exam: string) => examCore(exam) === examCore(text))
  );

/** A score 0–100, with a comma or a dot. Empty stays empty: an unmarked part is never 0%. */
export const readScore = (raw: string): MatchResult<number> =>
  matchCell(raw, WARNING_KEYS.score, (text: string) => {
    const normalized: string = text.replace(',', '.');

    if (!/^\d+(\.\d+)?$/.test(normalized)) {
      return undefined;
    }

    const score = Number(normalized);

    return score >= 0 && score <= 100 ? score : undefined;
  });

/**
 * The decision of one part. The file's decision wins over the thresholds (PRD Open Question #6);
 * an empty one with a score is proposed from the thresholds (FR-027); one that is none of the five
 * texts stays empty with a warning, never replaced by a proposal.
 */
export const matchDecision = (raw: string, score: number | null): MatchResult<string> => {
  const text: string = raw.trim();

  if (text === '') {
    return { value: proposeDecision(score) };
  }

  const decision: string | undefined = resultOfExam.find((item: string) => item === text);

  return decision === undefined ? unmatched<string>(WARNING_KEYS.decision, text) : matched(decision);
};
