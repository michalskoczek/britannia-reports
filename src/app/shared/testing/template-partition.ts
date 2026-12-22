import { FormGroup } from '@angular/forms';
import { TemplateKind } from '../../model/report-template.interface';
import { TEMPLATE_DOMAINS } from '../../templates/template-domain';

/**
 * The four sets one report's form is split into: what a template writes, what the student picker
 * writes, what the teacher judges per child, and what no widget reaches.
 */
export interface TemplatePartition {
  identity: readonly string[];
  perStudent: readonly string[];
  unreachable: readonly string[];
}

/**
 * Declares, inside a `describe` whose `beforeEach` renders the report, the specs that pin its
 * template boundary: the four sets are pairwise disjoint, together they name every control of the
 * form exactly once, and the template defaults are the values a fresh form holds. The semester
 * report's spec states the same assertions by hand (`semestr-report.component.spec.ts`).
 */
export const describeTemplatePartition = (
  kind: TemplateKind,
  form: () => FormGroup,
  partition: TemplatePartition
): void => {
  describe(`the ${kind} template field-domain partition`, () => {
    const sets = (): Record<string, readonly string[]> => ({
      template: TEMPLATE_DOMAINS[kind].fields,
      identity: partition.identity,
      perStudent: partition.perStudent,
      unreachable: partition.unreachable,
    });

    it('keeps the four sets pairwise disjoint', () => {
      const all: Record<string, readonly string[]> = sets();
      const names: string[] = Object.keys(all);

      names.forEach((left: string, index: number) => {
        names.slice(index + 1).forEach((right: string) => {
          const shared: string[] = all[left].filter((field: string) => all[right].includes(field));

          expect(shared)
            .withContext(`${left} and ${right} both claim: ${shared.join(', ')}`)
            .toEqual([]);
        });
      });
    });

    it('covers every control of the form exactly once', () => {
      // Sorted-array equality catches a duplicate *within* one set too.
      expect(Object.values(sets()).flat().sort()).toEqual(Object.keys(form().controls).sort());
    });

    it('declares defaults that match the ones the form is built with', () => {
      const defaults: Record<string, unknown> = TEMPLATE_DOMAINS[kind].defaults as unknown as Record<string, unknown>;

      // A fresh form shows today's date, which a template stores as no date (`helper/report-date/`).
      expect(form().get('date')!.value).toBeInstanceOf(Date);

      TEMPLATE_DOMAINS[kind].fields
        .filter((field: string) => field !== 'date')
        .forEach((field: string) => {
          expect(form().get(field)!.value).withContext(`default for ${field}`).toEqual(defaults[field]);
        });
    });
  });
};
