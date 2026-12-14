import { parseCsv } from './parse-csv';

describe('parseCsv', () => {
  it('reads comma-separated records', () => {
    expect(parseCsv('a,b,c\n1,2,3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ]);
  });

  it('keeps a separator, a line break and a doubled quote inside a quoted field', () => {
    expect(parseCsv('name,comment\nAnna,"Świetna praca, tak ""trzymaj""!\nDalej"')).toEqual([
      ['name', 'comment'],
      ['Anna', 'Świetna praca, tak "trzymaj"!\nDalej'],
    ]);
  });

  it('reads CRLF line ends', () => {
    expect(parseCsv('a,b\r\n1,2\r\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('drops a leading BOM', () => {
    expect(parseCsv('﻿Imie_nazwisko,Data\nAnna,2026-06-10')[0]).toEqual(['Imie_nazwisko', 'Data']);
  });

  it('drops trailing empty lines', () => {
    expect(parseCsv('a,b\n1,2\n\n\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('keeps empty fields, also the last one', () => {
    expect(parseCsv('a,b,c\n1,,\n')).toEqual([
      ['a', 'b', 'c'],
      ['1', '', ''],
    ]);
  });

  it('reads a semicolon file, the separator of Polish regional settings', () => {
    expect(parseCsv('a;b\n"1,5";2')).toEqual([
      ['a', 'b'],
      ['1,5', '2'],
    ]);
  });

  it('reads a tab file when the header has neither a comma nor a semicolon', () => {
    expect(parseCsv('a\tb\n1\t2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('reads nothing from an empty text', () => {
    expect(parseCsv('')).toEqual([]);
    expect(parseCsv('﻿\n')).toEqual([]);
  });
});
