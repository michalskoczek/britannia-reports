/**
 * Cambridge group import types (S-15, FR-025).
 *
 * The CSV export of the school's results spreadsheet is read in the browser into one
 * `ImportedCambridgeStudent` per row. Nothing here is stored: the file and the group live only
 * as long as the open report.
 */

/** One test row of a skill card: what `CambridgeReportComponent.createExamTerm` holds. */
export interface CambridgeExamTermValue {
  /** A local calendar date (midnight), never parsed from a string by `new Date(string)`. */
  date: Date | null;
  /** 0–100, or `null` for an unmarked part — never 0 in its place. */
  score: number | null;
  /** One of `resultOfExam`, or `null`. */
  result: string | null;
}

/**
 * The raw value of `CambridgeReportComponent.createForm()`: every control, in the same shape.
 * `date` holds a native `Date` here; the form itself may hold a `Moment` (the app's adapter).
 */
export interface CambridgeReportValue {
  studentName: string | null;
  name: string | null;
  sex: string | null;
  date: Date | null;
  class: string | null;
  teachers: string[] | null;
  studentBookTitle: string | null;
  ownTitleStudentBook: string | null;
  ownEducationMaterial: string | boolean;
  course: string | null;
  realizedMaterial: string | null;

  marks: string | null;
  avgMark: string | null;
  frequency: string | null;
  lead: string | null;
  respect: string | null;
  focus: string | null;
  pronunciation: string | null;
  vocabulary: string | null;
  prepareToLecture: string | null;
  homeworks: string | null;
  involvement: string | null;
  behaviour: string | null;

  typeOfExam: string | null;

  listeningA1Array: CambridgeExamTermValue[];
  writingAndReadingA1Array: CambridgeExamTermValue[];
  speakingA1Array: CambridgeExamTermValue[];

  listeningA2B1Array: CambridgeExamTermValue[];
  readingA2B1Array: CambridgeExamTermValue[];
  writingA2B1Array: CambridgeExamTermValue[];
  speakingA2B1Array: CambridgeExamTermValue[];

  listeningB2C1Array: CambridgeExamTermValue[];
  readingB2C1Array: CambridgeExamTermValue[];
  useOfEnglishB2C1Array: CambridgeExamTermValue[];
  writingB2C1Array: CambridgeExamTermValue[];
  speakingB2C1Array: CambridgeExamTermValue[];

  comments: (string | null)[];

  examRecommendationInNextTermCheckbox: boolean;
  examRecommendationAcceptCheckbox: boolean;
  examRecommendationNonCheckbox: boolean;
  examRecommendationCheckbox: boolean;
  examRecommendationResult: string | null;
  examRecommendation: string;
  examRecommendationOptions: string | null;

  learningRecommendations: string | null;
  recommendations: (string | null)[];

  signature: string | null;
}

/**
 * The settings common to a whole group: the Cambridge template domain without `typeOfExam`, which
 * stays per student, from the file (owner, 2026-12-14). `date` is `YYYY-MM-DD`, as in a template.
 */
export interface CambridgeGroupSettings {
  date: string | null;
  course: string | null;
  teachers: string[] | null;
  signature: string | null;
}

/** The names of the skill arrays of `CambridgeReportValue`. */
export type CambridgeExamArrayName = {
  [K in keyof CambridgeReportValue]: CambridgeReportValue[K] extends CambridgeExamTermValue[] ? K : never;
}[keyof CambridgeReportValue];

/**
 * A value of the file the import left empty, with the text the file held, so the teacher sees
 * exactly what to fill in by hand.
 */
export interface ImportWarning {
  /** A translate key naming the field, e.g. `cambridgeGroup.warning.class`. */
  field: string;
  /** The value as the file wrote it, trimmed. */
  original: string;
  /** The exam part the value belongs to, as the file names it (`Speaking`, `Use_of_English`). */
  part?: string;
}

/** One student of the file: a complete report and what could not be read into it. */
export interface ImportedCambridgeStudent {
  /** The row in the spreadsheet: the header is row 1, the first student row 2. */
  row: number;
  report: CambridgeReportValue;
  warnings: ImportWarning[];
}

/** What reading a file gives: the students, or one reason the whole file was refused. */
export type CambridgeCsvResult =
  | { ok: true; students: ImportedCambridgeStudent[] }
  | { ok: false; errorKey: string };

/** One Cambridge report's PDF before rendering (S-16): what `CambridgeReportComponent.pdfDocument` builds. */
export interface CambridgePdfDocument {
  /** The pdfmake document definition. */
  definition: unknown;
  /** The download name without `.pdf`; the browser adds it from the blob's type. */
  fileName: string;
}

/** The PDF of one student of a group (S-16). */
export interface GroupPdfDocument {
  /** The student's index in the group, in file order. */
  index: number;
  name: string;
  document: CambridgePdfDocument;
}
