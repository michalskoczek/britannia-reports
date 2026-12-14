import { ReportTemplate } from '../../model/report-template.interface';
import { TEMPLATE_DOMAIN_DEFAULTS } from '../../templates/template-domain';
import { filterTemplates } from './filter-templates';

describe('filterTemplates', () => {
  const template = (name: string, course: string | null = null): ReportTemplate => ({
    id: name.toLowerCase(),
    kind: 'semester',
    name,
    fields: { ...TEMPLATE_DOMAIN_DEFAULTS, course },
    createdAt: null,
  });

  const templates: ReportTemplate[] = [
    template('Klasa 5 semestr', 'Angielski ogólny'),
    template('Zajęcia łączone'),
    template('Grupa wieczorna', 'Konwersacje'),
  ];

  const names = (search: string): string[] =>
    filterTemplates(templates, search).map((item: ReportTemplate) => item.name);

  it('keeps every template for an empty search', () => {
    expect(names('')).toEqual(['Klasa 5 semestr', 'Zajęcia łączone', 'Grupa wieczorna']);
    expect(names('   ')).toEqual(['Klasa 5 semestr', 'Zajęcia łączone', 'Grupa wieczorna']);
  });

  it('ignores case and Polish diacritics, ł included', () => {
    expect(names('ZAJECIA')).toEqual(['Zajęcia łączone']);
    expect(names('laczone')).toEqual(['Zajęcia łączone']);
    expect(names('łącz')).toEqual(['Zajęcia łączone']);
  });

  it('matches the course too', () => {
    expect(names('konwers')).toEqual(['Grupa wieczorna']);
    expect(names('ogolny')).toEqual(['Klasa 5 semestr']);
  });

  it('collapses repeated spaces in the search', () => {
    expect(names('klasa   5')).toEqual(['Klasa 5 semestr']);
  });

  it('finds nothing when nothing matches', () => {
    expect(names('cambridge')).toEqual([]);
  });
});
