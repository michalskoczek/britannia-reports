/**
 * Report template types (FR-009…FR-012, FR-021).
 *
 * Stored at `users/{uid}/reportTemplates/{templateId}`, where `templateId` is
 * the normalized name for a semester template and `<kind>|<normalized name>`
 * for the other kinds — see `TemplatesService.templateId`. Ownership is the
 * path segment, not a field on the document; `firestore.rules` explains why.
 */

import { ReportType } from '../shared/enum/report-type.enum';

/**
 * The controls a template owns — properties of a *cohort*, never of a student.
 *
 * This interface is the boundary `S-04` (student picker) is built on: nothing
 * here identifies or assesses one child, so applying a template can never move
 * one student's grade onto another's report. Widening it is a deliberate act,
 * not a convenience — `src/app/semestr-report/semestr-report.component.spec.ts`
 * asserts the partition of all 48 form controls and fails when it drifts.
 */
export interface SemesterTemplateFields {
  reportType: ReportType;
  /**
   * A calendar date as `YYYY-MM-DD` — no time, no zone.
   *
   * The form control holds a `Moment` in the app and a `Date` in specs
   * (`app.config.ts` provides the moment adapter, specs provide the native one),
   * so neither type may cross this boundary: a round-trip that assumed one would
   * pass every spec and break in the browser. `SemestrReportComponent` converts
   * in both directions and nothing else needs to know which adapter is in play.
   */
  date: string | null;
  teachers: string[] | null;
  /**
   * Deliberately heterogeneous: `"1" | "2" | true | false`.
   *
   * The radio group binds the strings while the `onCheckboxChange*` handlers
   * write the booleans, and `generatePDF`'s book-title fallback chain depends on
   * the current mix. Store it verbatim — normalizing it to either type changes
   * what the PDF prints.
   */
  ownEducationMaterial: string | boolean;
  studentBookTitle: string | null;
  ownTitleStudentBook: string | null;
  course: string | null;
  realizedMaterial: string | null;
  signature: string | null;
  isExamRecommendation: boolean;
}

/** The semester template's fields under the name they had before the other kinds existed. */
export type ReportTemplateFields = SemesterTemplateFields;

/**
 * The year-end report's template fields: the semester form's cohort fields
 * without the period and the exam flag, plus the two "material completed"
 * checkboxes. `ownEducationMaterial` is stored verbatim for the same reason as
 * in the semester form.
 */
export interface YearTemplateFields {
  /** `YYYY-MM-DD`, as in `SemesterTemplateFields.date`. */
  date: string | null;
  course: string | null;
  teachers: string[] | null;
  ownEducationMaterial: string | boolean;
  studentBookTitle: string | null;
  ownTitleStudentBook: string | null;
  realizedMaterial: string | null;
  allMaterialCompleted: boolean;
  halfMaterialCompleted: boolean;
  signature: string | null;
}

/**
 * The Teddy Eddie report's template fields. `age` is the group's age, and
 * writing it rebuilds both path tables — which is why it is a template field
 * only, never one written when it already holds the same value.
 */
export interface TeddyEddieTemplateFields {
  /** `YYYY-MM-DD`, as in `SemesterTemplateFields.date`. */
  date: string | null;
  age: string | null;
}

/** The Cambridge report's template fields. */
export interface CambridgeTemplateFields {
  /** `YYYY-MM-DD`, as in `SemesterTemplateFields.date`. */
  date: string | null;
  course: string | null;
  teachers: string[] | null;
  signature: string | null;
  typeOfExam: string | null;
}

/**
 * Which report a template belongs to. Named `kind`, not `reportType`, because
 * `SemesterTemplateFields.reportType` already means the semester/trimester
 * period. A stored document without `kind` is a semester template — every
 * template saved before the other kinds existed.
 */
export type TemplateKind = 'semester' | 'year' | 'teddyEddie' | 'cambridge';

export interface TemplateFieldsByKind {
  semester: SemesterTemplateFields;
  year: YearTemplateFields;
  teddyEddie: TeddyEddieTemplateFields;
  cambridge: CambridgeTemplateFields;
}

/** The control names a template of one kind owns. */
export type TemplateFieldOf<K extends TemplateKind> = keyof TemplateFieldsByKind[K] & string;

/** The ten control names a semester template owns. */
export type TemplateField = TemplateFieldOf<'semester'>;

/** A template of one kind, as the app works with it. */
export interface ReportTemplateOf<K extends TemplateKind> {
  /** The document id: the normalized name, prefixed with the kind outside the semester report. */
  id: string;
  kind: K;
  /** The name as the teacher typed it. */
  name: string;
  fields: TemplateFieldsByKind[K];
  /** `null` until the server timestamp written on create has materialized. */
  createdAt: Date | null;
}

/** A template of any kind; `kind` narrows `fields`. */
export type ReportTemplate = { [K in TemplateKind]: ReportTemplateOf<K> }[TemplateKind];

/** A template of one kind on its way to being saved: no id yet, and no timestamp. */
export interface ReportTemplateDraftOf<K extends TemplateKind> {
  kind: K;
  name: string;
  fields: TemplateFieldsByKind[K];
}

/** A draft of any kind; `kind` narrows `fields`. */
export type ReportTemplateDraft = { [K in TemplateKind]: ReportTemplateDraftOf<K> }[TemplateKind];

/**
 * The stored document.
 *
 * `nameKey` is redundant with the document id on purpose — an id is not readable
 * from a document's own data in Firestore rules or in an export, and duplicating
 * it costs nothing.
 */
export interface ReportTemplateDocument {
  schemaVersion: number;
  kind: TemplateKind;
  name: string;
  nameKey: string;
  createdAt: unknown;
  fields: TemplateFieldsByKind[TemplateKind];
}
