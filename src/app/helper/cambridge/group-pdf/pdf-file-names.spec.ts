import { safeFileName, uniquePdfNames, zipFileName } from './pdf-file-names';

describe('safeFileName', () => {
  it('replaces characters a file system refuses and drops trailing dots and spaces', () => {
    expect(safeFileName('a/b\\c:d*e?f"g<h>i|j')).toBe('a_b_c_d_e_f_g_h_i_j');
    expect(safeFileName('Anna\u0007Nowak')).toBe('Anna_Nowak');
    expect(safeFileName(' Anna. . ')).toBe('Anna');
  });

  it('keeps Polish letters, dashes and underscores', () => {
    expect(safeFileName('Łucja-Żółć_cambridge_report')).toBe('Łucja-Żółć_cambridge_report');
  });
});

describe('uniquePdfNames', () => {
  it('adds .pdf and keeps the order', () => {
    expect(uniquePdfNames(['Anna-Nowak_cambridge_report', 'Jan-Kot_cambridge_report'])).toEqual([
      'Anna-Nowak_cambridge_report.pdf',
      'Jan-Kot_cambridge_report.pdf',
    ]);
  });

  it('numbers repeated names from (2), ignoring case', () => {
    expect(uniquePdfNames(['Anna', 'Jan', 'anna', 'Anna'])).toEqual([
      'Anna.pdf',
      'Jan.pdf',
      'anna (2).pdf',
      'Anna (3).pdf',
    ]);
  });

  it('skips a number a student already holds as their own name', () => {
    expect(uniquePdfNames(['Anna (2)', 'Anna', 'Anna'])).toEqual(['Anna (2).pdf', 'Anna.pdf', 'Anna (3).pdf']);
  });

  it('cleans each name and falls back to "raport" when nothing is left', () => {
    expect(uniquePdfNames(['Anna/Nowak', '...'])).toEqual(['Anna_Nowak.pdf', 'raport.pdf']);
  });

  it('gives nothing for no files', () => {
    expect(uniquePdfNames([])).toEqual([]);
  });
});

describe('zipFileName', () => {
  it('is Raporty_Cambridge_ and the CSV name without its extension', () => {
    expect(zipFileName('przyklad-yle.csv')).toBe('Raporty_Cambridge_przyklad-yle.zip');
    expect(zipFileName('grupa.A2.csv')).toBe('Raporty_Cambridge_grupa.A2.zip');
    expect(zipFileName('grupa')).toBe('Raporty_Cambridge_grupa.zip');
  });

  it('replaces characters a file system refuses', () => {
    expect(zipFileName('klasa 4:b?.csv')).toBe('Raporty_Cambridge_klasa 4_b_.zip');
  });

  it('drops the suffix when the CSV name gives nothing', () => {
    expect(zipFileName('.csv')).toBe('Raporty_Cambridge.zip');
    expect(zipFileName('')).toBe('Raporty_Cambridge.zip');
  });
});
