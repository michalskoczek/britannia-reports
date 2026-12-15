import { zipSync, Zippable } from 'fflate';

/** One rendered PDF: its name inside the download (with `.pdf`) and its bytes. */
export interface PdfFile {
  name: string;
  bytes: Uint8Array;
}

/**
 * One ZIP holding the files. Stored without compression (level 0): a PDF is already compressed, so
 * deflating it again costs time on a phone and saves almost nothing. Names must be unique
 * (`uniquePdfNames`); a repeated one would silently replace a file, so it throws instead.
 */
export const zipPdfs = (files: PdfFile[]): Uint8Array => {
  const entries: Zippable = {};
  for (const file of files) {
    if (file.name in entries) {
      throw new Error(`Duplicate file name in ZIP: ${file.name}`);
    }
    entries[file.name] = file.bytes;
  }
  return zipSync(entries, { level: 0 });
};
