import {
  CambridgeCsvResult,
  CambridgeExamArrayName,
  CambridgeExamTermValue,
  CambridgeReportValue,
  ImportWarning,
  ImportedCambridgeStudent,
} from '../../../model/cambridge-import.interface';
import { ExamTypes } from '../../../shared/enum/exam-type.enum';
import { RECOMMENDATION_TAKE_EXAM } from '../../../shared/exams';
import {
  MatchResult,
  WARNING_KEYS,
  matchClass,
  matchCourse,
  matchDecision,
  matchExamType,
  matchRecommendation,
  matchRecommendedExam,
  matchSignature,
  matchTeacher,
  readDate,
  readScore,
} from './match-options';
import { parseCsv } from './parse-csv';

/** The translate keys of a refused file, one reason each. */
export const CSV_ERROR_KEYS = {
  empty: 'cambridgeGroup.error.empty',
  noName: 'cambridgeGroup.error.noName',
  noScores: 'cambridgeGroup.error.noScores',
  noStudents: 'cambridgeGroup.error.noStudents',
} as const;

const NAME_COLUMN = 'Imie_nazwisko';
const SCORE_SUFFIX = '_wynik';

export type PartArrays = Readonly<Record<string, CambridgeExamArrayName>>;

/** The form array each part of the file fills, per exam family. In YLE `Reading` is reading and writing. */
const A1_PARTS: PartArrays = {
  Listening: 'listeningA1Array',
  Reading: 'writingAndReadingA1Array',
  Speaking: 'speakingA1Array',
};

const A2B1_PARTS: PartArrays = {
  Listening: 'listeningA2B1Array',
  Reading: 'readingA2B1Array',
  Writing: 'writingA2B1Array',
  Speaking: 'speakingA2B1Array',
};

const B2C1_PARTS: PartArrays = {
  Listening: 'listeningB2C1Array',
  Reading: 'readingB2C1Array',
  Use_of_English: 'useOfEnglishB2C1Array',
  Writing: 'writingB2C1Array',
  Speaking: 'speakingB2C1Array',
};

/** The form array each part of the file fills under `typeOfExam`; empty for an unknown type. */
export const partArraysFor = (typeOfExam: string | null): PartArrays => {
  switch (typeOfExam) {
    case ExamTypes.STARTERS:
    case ExamTypes.MOVERS:
    case ExamTypes.FLYERS:
      return A1_PARTS;
    case ExamTypes.A2_KEY:
    case ExamTypes.B1_PRELIMINARY:
      return A2B1_PARTS;
    case ExamTypes.B2_FIRST:
    case ExamTypes.C1_ADVANCED:
      return B2C1_PARTS;
    default:
      return {};
  }
};

/** A blank Cambridge report: the defaults of `CambridgeReportComponent.createForm()`, but without its prefilled date. */
export const emptyCambridgeReport = (): CambridgeReportValue => ({
  studentName: null,
  name: null,
  sex: null,
  date: null,
  class: null,
  teachers: null,
  studentBookTitle: null,
  ownTitleStudentBook: null,
  ownEducationMaterial: false,
  course: null,
  realizedMaterial: null,
  marks: null,
  avgMark: null,
  frequency: null,
  lead: null,
  respect: null,
  focus: null,
  pronunciation: null,
  vocabulary: null,
  prepareToLecture: null,
  homeworks: null,
  involvement: null,
  behaviour: null,
  typeOfExam: null,
  listeningA1Array: [],
  writingAndReadingA1Array: [],
  speakingA1Array: [],
  listeningA2B1Array: [],
  readingA2B1Array: [],
  writingA2B1Array: [],
  speakingA2B1Array: [],
  listeningB2C1Array: [],
  readingB2C1Array: [],
  useOfEnglishB2C1Array: [],
  writingB2C1Array: [],
  speakingB2C1Array: [],
  comments: [],
  examRecommendationInNextTermCheckbox: false,
  examRecommendationAcceptCheckbox: false,
  examRecommendationNonCheckbox: false,
  examRecommendationCheckbox: false,
  examRecommendationResult: null,
  examRecommendation: '',
  examRecommendationOptions: null,
  learningRecommendations: null,
  recommendations: [],
  signature: null,
});

/** One row of the file, its cells by column name; a column the file lacks reads as empty. */
type RowReader = (column: string) => string;

const rowReader =
  (header: string[], cells: string[]): RowReader =>
  (column: string): string => {
    const index: number = header.indexOf(column);

    return index === -1 ? '' : (cells[index] ?? '').trim();
  };

/** Takes a match's value and keeps its warning, if any, tagged with the part it came from. */
const take = <T>(result: MatchResult<T>, warnings: ImportWarning[], part?: string): T | null => {
  if (result.warning) {
    warnings.push(part === undefined ? result.warning : { ...result.warning, part });
  }

  return result.value;
};

/**
 * One test row of a part. An unmarked part keeps its date and has no score and no decision. A part
 * without a date of its own takes the report's.
 */
const readPart = (
  cell: RowReader,
  part: string,
  reportDate: Date | null,
  warnings: ImportWarning[]
): CambridgeExamTermValue => {
  const dateCell: string = cell(`${part}_data`);
  // Only an empty cell takes the report's date: an unreadable one stays empty, as its warning says.
  const date: Date | null = dateCell === '' ? reportDate : take(readDate(dateCell), warnings, part);
  const score: number | null = take(readScore(cell(`${part}${SCORE_SUFFIX}`)), warnings, part);
  const result: string | null = take(matchDecision(cell(`${part}_decyzja`), score), warnings, part);

  return { date, score, result };
};

const readStudent = (cell: RowReader, parts: string[], row: number): ImportedCambridgeStudent => {
  const warnings: ImportWarning[] = [];
  const report: CambridgeReportValue = emptyCambridgeReport();

  report.studentName = cell(NAME_COLUMN);
  report.date = take(readDate(cell('Data')), warnings);
  report.class = take(matchClass(cell('Klasa')), warnings);
  report.teachers = take(matchTeacher(cell('Lektor')), warnings);
  report.course = take(matchCourse(cell('Kurs')), warnings);
  report.typeOfExam = take(matchExamType(cell('Rodzaj_egzaminu')), warnings);

  const partArrays: PartArrays = partArraysFor(report.typeOfExam);

  parts.forEach((part: string) => {
    if (part in partArrays) {
      report[partArrays[part]] = [readPart(cell, part, report.date, warnings)];
      return;
    }

    // No test to put the score in (an unknown exam type, or a part the type does not have), so it is
    // listed like any other value that fits nothing: the teacher must not lose it unnoticed.
    const score: string = cell(`${part}${SCORE_SUFFIX}`);

    if (score !== '') {
      warnings.push({ field: WARNING_KEYS.score, original: score, part });
    }
  });

  const comment: string = cell('Komentarz');
  report.comments = comment === '' ? [] : [comment];

  report.examRecommendationOptions = take(matchRecommendation(cell('Rekomendacja')), warnings);

  // The recommended exam means something only with "I recommend the exam"; the form clears it otherwise.
  const recommendedExam: string = cell('Rekomendowany_poziom');

  if (report.examRecommendationOptions === RECOMMENDATION_TAKE_EXAM) {
    report.examRecommendationResult = take(matchRecommendedExam(recommendedExam), warnings);
  } else if (report.examRecommendationOptions === null && recommendedExam !== '') {
    // No recommendation to put it under (empty or unrecognised): listed, so it is not lost.
    warnings.push({ field: WARNING_KEYS.recommendedExam, original: recommendedExam });
  }

  report.signature = take(matchSignature(cell('Podpis')), warnings);

  return { row, report, warnings };
};

/**
 * Reads the CSV export of the Cambridge results spreadsheet into one report per student. The
 * variant (YLE, A2-B1, B2-C1) is not named: every `*_wynik` column is one exam part, and the
 * student's exam type decides which of them become tests; a score of any other part is listed as a
 * warning. Unknown columns are ignored and a value
 * that fits no option stays empty with a warning; only a file that is not such an export is refused.
 */
export const readCambridgeCsv = (text: string): CambridgeCsvResult => {
  const records: string[][] = parseCsv(text);

  if (records.length === 0) {
    return { ok: false, errorKey: CSV_ERROR_KEYS.empty };
  }

  const header: string[] = records[0].map((column: string) => column.trim());

  if (!header.includes(NAME_COLUMN)) {
    return { ok: false, errorKey: CSV_ERROR_KEYS.noName };
  }

  const parts: string[] = header
    .filter((column: string) => column.endsWith(SCORE_SUFFIX) && column.length > SCORE_SUFFIX.length)
    .map((column: string) => column.slice(0, -SCORE_SUFFIX.length));

  if (parts.length === 0) {
    return { ok: false, errorKey: CSV_ERROR_KEYS.noScores };
  }

  const students: ImportedCambridgeStudent[] = records
    .slice(1)
    .map((cells: string[], index: number) => ({ cell: rowReader(header, cells), row: index + 2 }))
    .filter(({ cell }: { cell: RowReader }) => cell(NAME_COLUMN) !== '')
    .map(({ cell, row }: { cell: RowReader; row: number }) => readStudent(cell, parts, row));

  if (students.length === 0) {
    return { ok: false, errorKey: CSV_ERROR_KEYS.noStudents };
  }

  return { ok: true, students };
};
