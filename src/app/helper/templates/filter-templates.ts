import { ReportTemplate, TemplateKind } from '../../model/report-template.interface';
import { simplify } from '../students/filter-students';

/** The type filter of the templates page: every kind, or one. */
export type TemplateKindFilter = TemplateKind | 'all';

/**
 * The templates of the chosen kind whose name or course contains the search, ignoring case and
 * Polish diacritics, the way the student roster searches. An empty search keeps every template of
 * that kind. A Teddy Eddie template has no course, so only its name is searched.
 */
export const filterTemplates = <T extends ReportTemplate>(
  templates: readonly T[],
  search: string,
  kind: TemplateKindFilter = 'all',
): readonly T[] => {
  const query: string = simplify(search).trim();

  return templates.filter(
    (template: T) =>
      (kind === 'all' || template.kind === kind) &&
      [template.name, courseOf(template) ?? ''].some((text: string) => simplify(text).includes(query)),
  );
};

const courseOf = (template: ReportTemplate): string | null =>
  'course' in template.fields ? template.fields.course : null;
