import { decodeCsv } from './decode-csv';

describe('decodeCsv', () => {
  it('reads UTF-8, with or without a BOM', () => {
    const utf8: Uint8Array = new TextEncoder().encode('Regina Raczyńska');

    expect(decodeCsv(utf8.buffer as ArrayBuffer)).toBe('Regina Raczyńska');
    expect(decodeCsv(new Uint8Array([0xef, 0xbb, 0xbf, ...utf8]).buffer)).toBe('Regina Raczyńska');
  });

  it('reads a file Excel re-saved as Windows-1250 without losing the Polish letters', () => {
    // "Raczyńska, Wiśniewska, Łódź" in Windows-1250: ń 0xF1, ś 0x9C, Ł 0xA3, ó 0xF3, ź 0x9F.
    const bytes = new Uint8Array([
      0x52, 0x61, 0x63, 0x7a, 0x79, 0xf1, 0x73, 0x6b, 0x61, 0x2c, 0x20, 0x57, 0x69, 0x9c, 0x6e, 0x69, 0x65, 0x77, 0x73,
      0x6b, 0x61, 0x2c, 0x20, 0xa3, 0xf3, 0x64, 0x9f,
    ]);

    expect(decodeCsv(bytes.buffer)).toBe('Raczyńska, Wiśniewska, Łódź');
  });
});
