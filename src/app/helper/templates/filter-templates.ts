import { ReportTemplate } from '../../model/report-template.interface';
import { simplify } from '../students/filter-students';

/**
 * The templates whose name or course contains the search, ignoring case and Polish diacritics, the
 * way the student roster searches. An empty search keeps every template.
 */
export const filterTemplates = (templates: readonly ReportTemplate[], search: string): readonly ReportTemplate[] => {
  const query: string = simplify(search).trim();

  return templates.filter((template: ReportTemplate) =>
    [template.name, template.fields.course ?? ''].some((text: string) => simplify(text).includes(query)),
  );
};
