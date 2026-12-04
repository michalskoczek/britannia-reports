import { Student } from '../../model/student.interface';
import { Sex } from '../../shared/enum/sex.enum';
import { classCounts, classLabelKey, ClassCount, filterStudents } from './filter-students';

const CLASS_4 = 'Klasa 4 szkoły podstawowej';
const CLASS_5 = 'Klasa 5 szkoły podstawowej';

const student = (id: string, studentName: string, name: string | null, studentClass: string | null): Student => ({
  id,
  identity: { studentName, name, sex: Sex.FEMALE, class: studentClass },
  createdAt: null,
});

describe('filterStudents', () => {
  const students: readonly Student[] = [
    student('lucja', 'Łucja Wójcik', 'Lusia', CLASS_5),
    student('jan', 'Jan Kowalski', 'Jaś', CLASS_4),
    student('ola', 'Aleksandra Nowak', null, null),
  ];

  const found = (search: string, studentClass: string | null = null): string[] =>
    filterStudents(students, search, studentClass).map(({ id }: Student) => id);

  it('keeps everyone, in order, without a search and a class', () => {
    expect(found('')).toEqual(['lucja', 'jan', 'ola']);
    expect(found('   ')).toEqual(['lucja', 'jan', 'ola']);
  });

  it('ignores case and Polish diacritics on both sides', () => {
    expect(found('lucja wojcik')).toEqual(['lucja']);
    expect(found('WÓJ')).toEqual(['lucja']);
    expect(found('kowalśki')).toEqual(['jan']);
  });

  it('matches the name used in the report text too', () => {
    expect(found('jas')).toEqual(['jan']);
    expect(found('lusia')).toEqual(['lucja']);
  });

  it('does not match across the two names', () => {
    expect(found('kowalski jas')).toEqual([]);
  });

  it('combines the search with the class', () => {
    expect(found('', CLASS_4)).toEqual(['jan']);
    expect(found('lucja', CLASS_4)).toEqual([]);
  });

  it('reads a stored name that is not text', () => {
    const odd: Student = student('odd', 'Anna', 7 as unknown as string, null);

    expect(filterStudents([odd], '7', null)).toEqual([odd]);
  });
});

describe('classCounts', () => {
  it('lists only classes on the roster, in the order of the select, unknown ones last', () => {
    const counts: ClassCount[] = classCounts([
      student('a', 'A', null, 'Zerówka'),
      student('b', 'B', null, CLASS_5),
      student('c', 'C', null, CLASS_4),
      student('d', 'D', null, CLASS_5),
      student('e', 'E', null, null),
    ]);

    expect(counts).toEqual([
      { value: CLASS_4, labelKey: 'grade4PrimarySchool', count: 1 },
      { value: CLASS_5, labelKey: 'grade5PrimarySchool', count: 2 },
      { value: 'Zerówka', labelKey: 'Zerówka', count: 1 },
    ]);
  });
});

describe('classLabelKey', () => {
  it('gives a translate key for a known class and the value itself otherwise', () => {
    expect(classLabelKey('Osoba dorosła')).toBe('adult');
    expect(classLabelKey('Zerówka')).toBe('Zerówka');
  });
});
