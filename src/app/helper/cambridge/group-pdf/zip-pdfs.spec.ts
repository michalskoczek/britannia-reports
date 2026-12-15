import { unzipSync } from 'fflate';
import { zipPdfs } from './zip-pdfs';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

describe('zipPdfs', () => {
  it('packs the files so that unzipping gives back the same names and bytes', () => {
    const files = [
      { name: 'Anna.pdf', bytes: bytes('%PDF-1.3 Anna') },
      { name: 'Łucja Żółć.pdf', bytes: bytes('%PDF-1.3 Łucja') },
    ];

    const unpacked = unzipSync(zipPdfs(files));

    expect(Object.keys(unpacked)).toEqual(['Anna.pdf', 'Łucja Żółć.pdf']);
    expect(unpacked['Anna.pdf']).toEqual(files[0].bytes);
    expect(unpacked['Łucja Żółć.pdf']).toEqual(files[1].bytes);
  });

  it('stores the files without compressing them', () => {
    const content = bytes('%PDF'.repeat(1000));

    const zip = zipPdfs([{ name: 'a.pdf', bytes: content }]);

    expect(zip.length).toBeGreaterThan(content.length);
  });

  it('refuses a repeated name instead of losing a file', () => {
    expect(() =>
      zipPdfs([
        { name: 'a.pdf', bytes: bytes('1') },
        { name: 'a.pdf', bytes: bytes('2') },
      ]),
    ).toThrowError(/Duplicate file name/);
  });

  it('makes an empty but valid ZIP for no files', () => {
    expect(unzipSync(zipPdfs([]))).toEqual({});
  });
});
