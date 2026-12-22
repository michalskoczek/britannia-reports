/**
 * The field-domain boundary for report templates, one domain per report kind.
 *
 * One place answers "which controls does a template own", and everything else —
 * the gateway, the service, the panel, the report components, and the partition
 * assertions in each report's spec — reads it from here. Data only: no Angular
 * imports, so it can be imported from anywhere including a plain Node script.
 *
 * For each report, four sets partition all of its form's controls exactly once
 * (the semester sets below, then the year-end, Teddy Eddie and Cambridge ones).
 * That is asserted, not asserted-in-prose: a change that adds a control or moves
 * one across the boundary fails a spec instead of quietly letting a template
 * write a student's identity or assessment.
 */

import {
  CambridgeTemplateFields,
  ReportTemplateFields,
  TeddyEddieTemplateFields,
  TemplateField,
  TemplateFieldOf,
  TemplateFieldsByKind,
  TemplateKind,
  YearTemplateFields,
} from '../model/report-template.interface';
import { ReportType } from '../shared/enum/report-type.enum';

/**
 * Bumped only when a stored document's shape changes incompatibly.
 *
 * Widening `TEMPLATE_DOMAIN` does not qualify: `TemplatesService` treats any key
 * a document lacks as that key's default, so templates saved at version 1 keep
 * working after `S-04` adds fields. The version exists for the change that
 * cannot be handled that way.
 */
export const TEMPLATE_SCHEMA_VERSION = 1;

/**
 * The ten controls a template reads and writes.
 *
 * Iterate this rather than hand-listing fields — apply, collect and diff all do,
 * which is what keeps them in agreement when the domain widens.
 */
export const TEMPLATE_DOMAIN = [
  'reportType',
  'date',
  'teachers',
  'ownEducationMaterial',
  'studentBookTitle',
  'ownTitleStudentBook',
  'course',
  'realizedMaterial',
  'signature',
  'isExamRecommendation',
] as const satisfies readonly TemplateField[];

/**
 * The value each domain control holds in a freshly created form.
 *
 * Must match `SemestrReportComponent.createForm()` exactly. Two things depend on
 * it: "is this template empty" (US-01's no-op apply) and "would applying clear
 * something the teacher typed" (the FR-011 dialog). A default that drifted from
 * the form would make both answers wrong in the same direction — silently.
 *
 * `date` is the exception, in every kind: a fresh form shows today's date, which the report collects
 * as `null` because the teacher did not choose it (`helper/report-date/report-date.ts`).
 */
export const TEMPLATE_DOMAIN_DEFAULTS: Readonly<ReportTemplateFields> = {
  reportType: ReportType.TRIMESTER,
  date: null,
  teachers: null,
  ownEducationMaterial: false,
  studentBookTitle: null,
  ownTitleStudentBook: null,
  course: null,
  realizedMaterial: null,
  signature: null,
  isExamRecommendation: false,
};

/**
 * Who the report is about. A template must never write these — this is the half
 * of the boundary that makes "a parent received another child's grade"
 * unreachable, and `S-04`'s student picker owns them instead.
 */
export const STUDENT_IDENTITY_FIELDS = ['studentName', 'name', 'sex', 'class'] as const;

/**
 * Judgements about one child: the six required descriptive-mark selects, plus
 * attendance, the average mark, the free-text comment, the Cambridge
 * recommendation flag, and the two exam-recommendation value controls.
 *
 * Deliberately outside the template domain even though pre-filling them would
 * save clicks. A template that carried them would turn "the teacher overlooked
 * one select" into "a parent received a PDF carrying another student's grade" —
 * the worst failure available to this product.
 *
 * `S-04` added one writer of these values that is not the teacher: when `sex`
 * changes, `SemestrReportComponent` re-maps the six descriptive-mark controls to
 * the matching gender's wording of the *same* sentence, because their option
 * lists are sex-dependent and a control left holding the other variant renders
 * blank while still passing `required`. That changes values inside this set; it
 * does not move a single field across the partition, and the student picker's
 * own domain is still `STUDENT_IDENTITY_FIELDS` and nothing else. Do not read
 * the remap as a widening of what a picker or a template may reach.
 */
export const PER_STUDENT_FIELDS = [
  'pronunciation',
  'vocabulary',
  'prepareToLecture',
  'homeworks',
  'involvement',
  'behaviour',
  'frequency',
  'avgMark',
  'additionalComment',
  'recommendationToCambridgeExam',
  'examRecommendationOptions',
  'examRecommendationResult',
] as const;

/**
 * Declared in `createForm()` but bound nowhere in
 * `semestr-report.component.html`, so no user can reach them: the fourteen
 * `FormArray`s (the template binds no `formArrayName`) plus eight controls with
 * no widget.
 *
 * They are listed rather than dropped because they are still part of the frozen
 * form contract, and the partition has to account for all 48 controls to be an
 * exhaustive one. Removing them is its own change.
 */
export const UNREACHABLE_FIELDS = [
  'comments',
  'recommendations',
  'listeningA1Array',
  'writingAndReadingA1Array',
  'speakingA1Array',
  'listeningA2B1Array',
  'readingA2B1Array',
  'writingA2B1Array',
  'speakingA2B1Array',
  'listeningB2C1Array',
  'readingB2C1Array',
  'useOfEnglishB2C1Array',
  'writingB2C1Array',
  'speakingB2C1Array',
  'lead',
  'respect',
  'focus',
  'typeOfExam',
  'learningRecommendations',
  'examRecommendation',
  'examRecommendationAcceptCheckbox',
  'examRecommendationNonCheckbox',
] as const;

/** The year-end report's template controls. */
export const YEAR_TEMPLATE_DOMAIN = [
  'date',
  'course',
  'teachers',
  'ownEducationMaterial',
  'studentBookTitle',
  'ownTitleStudentBook',
  'realizedMaterial',
  'allMaterialCompleted',
  'halfMaterialCompleted',
  'signature',
] as const satisfies readonly TemplateFieldOf<'year'>[];

/** Must match `YearReportComponent.createForm()` exactly, for the reason `TEMPLATE_DOMAIN_DEFAULTS` gives. */
export const YEAR_TEMPLATE_DEFAULTS: Readonly<YearTemplateFields> = {
  date: null,
  course: null,
  teachers: null,
  ownEducationMaterial: false,
  studentBookTitle: null,
  ownTitleStudentBook: null,
  realizedMaterial: null,
  allMaterialCompleted: false,
  halfMaterialCompleted: false,
  signature: null,
};

/** What the student picker writes in the year-end report. */
export const YEAR_STUDENT_IDENTITY_FIELDS = ['studentName', 'class'] as const;

/**
 * Judgements about one child in the year-end report: the evaluation table, its seven "delete row"
 * toggles, the development path (built from the picked class) and the comment.
 */
export const YEAR_PER_STUDENT_FIELDS = [
  'eofEvaluation',
  'frequency',
  'certificationPurposeOnThisYear',
  'readinessToContinueOnNextLevel',
  'examRecommendationInTable',
  'parentDecision',
  'recommendationInNextYear',
  'eofEvaluationDelete',
  'frequencyDelete',
  'certificationPurposeOnThisYearDelete',
  'examRecommendationInTableDelete',
  'parentDecisionDelete',
  'recommendationInNextYearInTableDelete',
  'readinessToContinueOnNextLevelDelete',
  'developmentLanguageSkillsArray',
  'additionalComment',
] as const;

/** Declared in the year-end form but bound to no widget. */
export const YEAR_UNREACHABLE_FIELDS = ['name', 'sex', 'comments'] as const;

/** The Teddy Eddie report's template controls. */
export const TEDDY_EDDIE_TEMPLATE_DOMAIN = ['date', 'age'] as const satisfies readonly TemplateFieldOf<'teddyEddie'>[];

/** Must match `TeddyEddieReportComponent.form` exactly, for the reason `TEMPLATE_DOMAIN_DEFAULTS` gives. */
export const TEDDY_EDDIE_TEMPLATE_DEFAULTS: Readonly<TeddyEddieTemplateFields> = {
  date: null,
  age: null,
};

/** What the student picker writes in the Teddy Eddie report. */
export const TEDDY_EDDIE_STUDENT_IDENTITY_FIELDS = ['studentName'] as const;

/** The two path tables, which `age` builds and the teacher fills per child. */
export const TEDDY_EDDIE_PER_STUDENT_FIELDS = ['teddyEddieArray', 'developmentLanguageSkillsArray'] as const;

/** Declared in the Teddy Eddie form but bound to no widget. */
export const TEDDY_EDDIE_UNREACHABLE_FIELDS = [
  'name',
  'class',
  'course',
  'avgMark',
  'frequency',
  'learningRecommendations',
  'additionalComment',
  'signature',
  'recommendations',
] as const;

/**
 * The Cambridge report's template controls. `typeOfExam` is a cohort property (one group sits one
 * exam), but changing it starts the tests over — see `CambridgeReportComponent.startExamTypeOver`.
 */
export const CAMBRIDGE_TEMPLATE_DOMAIN = [
  'date',
  'course',
  'teachers',
  'signature',
  'typeOfExam',
] as const satisfies readonly TemplateFieldOf<'cambridge'>[];

/** Must match `CambridgeReportComponent.createForm()` exactly, for the reason `TEMPLATE_DOMAIN_DEFAULTS` gives. */
export const CAMBRIDGE_TEMPLATE_DEFAULTS: Readonly<CambridgeTemplateFields> = {
  date: null,
  course: null,
  teachers: null,
  signature: null,
  typeOfExam: null,
};

/** What the student picker writes in the Cambridge report. */
export const CAMBRIDGE_STUDENT_IDENTITY_FIELDS = ['studentName', 'class'] as const;

/** One child's tests, comments and the recommendation made for them. */
export const CAMBRIDGE_PER_STUDENT_FIELDS = [
  'listeningA1Array',
  'writingAndReadingA1Array',
  'speakingA1Array',
  'listeningA2B1Array',
  'readingA2B1Array',
  'writingA2B1Array',
  'speakingA2B1Array',
  'listeningB2C1Array',
  'readingB2C1Array',
  'useOfEnglishB2C1Array',
  'writingB2C1Array',
  'speakingB2C1Array',
  'comments',
  'examRecommendationOptions',
  'examRecommendationResult',
] as const;

/** Declared in the Cambridge form (copied from the semester one) but bound to no widget. */
export const CAMBRIDGE_UNREACHABLE_FIELDS = [
  'name',
  'sex',
  'studentBookTitle',
  'ownTitleStudentBook',
  'ownEducationMaterial',
  'realizedMaterial',
  'marks',
  'avgMark',
  'frequency',
  'lead',
  'respect',
  'focus',
  'pronunciation',
  'vocabulary',
  'prepareToLecture',
  'homeworks',
  'involvement',
  'behaviour',
  'examRecommendationInNextTermCheckbox',
  'examRecommendationAcceptCheckbox',
  'examRecommendationNonCheckbox',
  'examRecommendationCheckbox',
  'examRecommendation',
  'learningRecommendations',
  'recommendations',
] as const;

/** One kind's template controls and the value each holds in a fresh form. */
export interface TemplateDomain<K extends TemplateKind> {
  fields: readonly TemplateFieldOf<K>[];
  defaults: Readonly<TemplateFieldsByKind[K]>;
}

/**
 * Every kind's domain. The service, and later the panel and the editor, iterate
 * the entry for a template's kind, so the semester report is the first entry
 * rather than a special case.
 */
export const TEMPLATE_DOMAINS: { readonly [K in TemplateKind]: TemplateDomain<K> } = {
  semester: { fields: TEMPLATE_DOMAIN, defaults: TEMPLATE_DOMAIN_DEFAULTS },
  year: { fields: YEAR_TEMPLATE_DOMAIN, defaults: YEAR_TEMPLATE_DEFAULTS },
  teddyEddie: { fields: TEDDY_EDDIE_TEMPLATE_DOMAIN, defaults: TEDDY_EDDIE_TEMPLATE_DEFAULTS },
  cambridge: { fields: CAMBRIDGE_TEMPLATE_DOMAIN, defaults: CAMBRIDGE_TEMPLATE_DEFAULTS },
};

/** Whether a stored `kind` value names a kind this app knows. */
export const isTemplateKind = (value: unknown): value is TemplateKind =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(TEMPLATE_DOMAINS, value);
