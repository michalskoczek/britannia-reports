import { Student } from '../../model/student.interface';
import { classes } from '../../shared/select-values';

/** One class present on the roster, with how many students are in it. */
export interface ClassCount {
  value: string;
  labelKey: string;
  count: number;
}

/**
 * The translate key a stored `class` value is listed under.
 *
 * The stored value is the Polish label, because the report form's control holds
 * it too. Looking the key up keeps the English roster English. A value from an
 * older option list renders as itself.
 */
export const classLabelKey = (value: string): string =>
  classes.find((option: { label: string; value: string }) => option.value === value)?.label ?? value;

/** The classes students are in, in the order of the class select. Unknown values come last. */
export const classCounts = (students: readonly Student[]): ClassCount[] => {
  const counts = new Map<string, number>();

  for (const { identity } of students) {
    if (identity.class) {
      counts.set(identity.class, (counts.get(identity.class) ?? 0) + 1);
    }
  }

  const known: string[] = classes.map((option: { label: string; value: string }) => option.value);
  const present: string[] = [
    ...known.filter((value: string) => counts.has(value)),
    ...[...counts.keys()].filter((value: string) => !known.includes(value)),
  ];

  return present.map((value: string) => ({ value, labelKey: classLabelKey(value), count: counts.get(value) ?? 0 }));
};

/** `null` as the class means every class. */
export const filterStudents = (
  students: readonly Student[],
  search: string,
  studentClass: string | null
): readonly Student[] => {
  const query: string = simplify(search).trim();

  return students.filter(
    ({ identity }: Student) =>
      (studentClass === null || identity.class === studentClass) &&
      [identity.studentName, identity.name ?? ''].some((name: string) => simplify(name).includes(query))
  );
};

/** Lower case without diacritics. `ł` is a letter of its own, so `normalize` leaves it alone. Also the templates search. */
export const simplify = (text: string): string =>
  // `String`, because a stored value's type is the document's promise, not the compiler's.
  String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ł/g, 'l')
    .replace(/\s+/g, ' ');
