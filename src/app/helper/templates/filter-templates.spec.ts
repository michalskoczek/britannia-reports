import { ReportTemplate } from '../../model/report-template.interface';
import {
  CAMBRIDGE_TEMPLATE_DEFAULTS,
  TEDDY_EDDIE_TEMPLATE_DEFAULTS,
  TEMPLATE_DOMAIN_DEFAULTS,
  YEAR_TEMPLATE_DEFAULTS,
} from '../../templates/template-domain';
import { filterTemplates, TemplateKindFilter } from './filter-templates';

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

  describe('by kind', () => {
    const mixed: ReportTemplate[] = [
      ...templates,
      { id: 'year|klasa 6', kind: 'year', name: 'Klasa 6', fields: { ...YEAR_TEMPLATE_DEFAULTS, course: 'Konwersacje' }, createdAt: null },
      { id: 'teddyEddie|maluchy', kind: 'teddyEddie', name: 'Maluchy', fields: { ...TEDDY_EDDIE_TEMPLATE_DEFAULTS }, createdAt: null },
      { id: 'cambridge|klasa 7', kind: 'cambridge', name: 'Klasa 7', fields: { ...CAMBRIDGE_TEMPLATE_DEFAULTS }, createdAt: null },
    ];

    const namesOf = (search: string, kind: TemplateKindFilter): string[] =>
      filterTemplates(mixed, search, kind).map((item: ReportTemplate) => item.name);

    it('keeps every kind for "all", the default', () => {
      expect(namesOf('', 'all').length).toBe(6);
      expect(filterTemplates(mixed, '').length).toBe(6);
    });

    it('keeps only the chosen kind', () => {
      expect(namesOf('', 'year')).toEqual(['Klasa 6']);
      expect(namesOf('', 'teddyEddie')).toEqual(['Maluchy']);
      expect(namesOf('', 'cambridge')).toEqual(['Klasa 7']);
      expect(namesOf('', 'semester')).toEqual(['Klasa 5 semestr', 'Zajęcia łączone', 'Grupa wieczorna']);
    });

    it('combines the kind with the search', () => {
      expect(namesOf('konwers', 'all')).toEqual(['Grupa wieczorna', 'Klasa 6']);
      expect(namesOf('konwers', 'year')).toEqual(['Klasa 6']);
      expect(namesOf('klasa', 'cambridge')).toEqual(['Klasa 7']);
      expect(namesOf('maluchy', 'year')).toEqual([]);
    });
  });
});
