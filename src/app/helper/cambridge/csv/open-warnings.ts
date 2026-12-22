import {
  CambridgeExamArrayName,
  CambridgeExamTermValue,
  CambridgeReportValue,
  ImportWarning,
} from '../../../model/cambridge-import.interface';
import { WARNING_KEYS } from './match-options';
import { PartArrays, partArraysFor } from './read-cambridge-csv';

/** The recommendation option "take the exam": the only one with a recommended exam to fill in. */
const RECOMMENDATION_TAKE_EXAM = '3';

const isFilled = (value: string | null | undefined): boolean => value !== null && value !== undefined && value !== '';

/** Whether a test of the part holds the value the warning is about. */
const termHolds = (field: string, term: CambridgeExamTermValue): boolean => {
  switch (field) {
    case WARNING_KEYS.date:
      return term.date !== null;
    case WARNING_KEYS.score:
      return term.score !== null;
    case WARNING_KEYS.decision:
      return isFilled(term.result);
    default:
      return false;
  }
};

/** A part warning: resolved when a test of the part, under the report's current exam type, holds the value. */
const partResolved = (warning: ImportWarning, part: string, report: CambridgeReportValue): boolean => {
  const arrays: PartArrays = partArraysFor(report.typeOfExam);

  if (!(part in arrays)) {
    return false;
  }

  const arrayName: CambridgeExamArrayName = arrays[part];

  return report[arrayName].some((term: CambridgeExamTermValue) => termHolds(warning.field, term));
};

const isResolved = (warning: ImportWarning, report: CambridgeReportValue): boolean => {
  if (warning.part !== undefined) {
    return partResolved(warning, warning.part, report);
  }

  switch (warning.field) {
    case WARNING_KEYS.date:
      return report.date !== null;
    case WARNING_KEYS.class:
      return isFilled(report.class);
    case WARNING_KEYS.teacher:
      return (report.teachers ?? []).length > 0;
    case WARNING_KEYS.course:
      return isFilled(report.course);
    case WARNING_KEYS.typeOfExam:
      return isFilled(report.typeOfExam);
    case WARNING_KEYS.recommendation:
      return isFilled(report.examRecommendationOptions);
    case WARNING_KEYS.signature:
      return isFilled(report.signature);
    case WARNING_KEYS.recommendedExam:
      // "Next test" and "not this year" have no exam to fill in, so choosing either settles it too.
      return (
        isFilled(report.examRecommendationResult) ||
        (isFilled(report.examRecommendationOptions) && report.examRecommendationOptions !== RECOMMENDATION_TAKE_EXAM)
      );
    default:
      return false;
  }
};

/**
 * The warnings of the file whose field is still empty in `report`, in their order (S-22). A pure
 * function of the current values: filling a field settles its warning, clearing it brings it back. A
 * part the report's current exam type does not have, and a field this helper does not know, stay open.
 */
export const openWarnings = (warnings: readonly ImportWarning[], report: CambridgeReportValue): ImportWarning[] =>
  warnings.filter((warning: ImportWarning) => !isResolved(warning, report));
