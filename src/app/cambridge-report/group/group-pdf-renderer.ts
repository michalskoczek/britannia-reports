// @ts-expect-error pdfmake
import pdfMake from 'pdfmake/build/pdfmake';
// @ts-expect-error pdfFonts
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { GroupPdfDocument } from '../../model/cambridge-import.interface';
import { uniquePdfNames } from '../../helper/cambridge/group-pdf/pdf-file-names';
import { PdfFile } from '../../helper/cambridge/group-pdf/zip-pdfs';

pdfMake.vfs = pdfFonts.vfs;

/** Where a run stands: `done` files of `total` are ready; `currentName` is being made, `null` at the end. */
export interface RenderProgress {
  done: number;
  total: number;
  currentName: string | null;
}

/** Turns one pdfmake definition into the bytes of a PDF. */
export type RenderPdfBytes = (definition: unknown) => Promise<Uint8Array>;

interface PdfMakeBrowserModule {
  createPdf(definition: unknown): { getBuffer(): Promise<Uint8Array | ArrayBuffer> };
}

/** The real renderer: pdfmake's `getBuffer()`, the same `createPdf` the single "Generuj PDF" uses. */
export const renderWithPdfMake: RenderPdfBytes = async (definition) => {
  const buffer = await (pdfMake as PdfMakeBrowserModule).createPdf(definition).getBuffer();
  return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
};

/** A macrotask, so the browser paints the progress and handles a click on "Przerwij" between files. */
const yieldToBrowser = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Renders the group's PDFs one after another, in the given order, with names unique inside the
 * download. pdfmake blocks the main thread while it lays out one file, so files are made one at a
 * time with a yield before each: that keeps the progress moving and lets a cancel land between files.
 * Rejects with the signal's reason (an `AbortError` by default) once `signal` is aborted; the file in
 * progress is finished but not returned, and no further file is started.
 */
export const renderPdfs = async (
  documents: GroupPdfDocument[],
  onProgress: (progress: RenderProgress) => void,
  signal: AbortSignal,
  render: RenderPdfBytes = renderWithPdfMake,
): Promise<PdfFile[]> => {
  const names = uniquePdfNames(documents.map(({ document }) => document.fileName));
  const total = documents.length;
  const files: PdfFile[] = [];

  for (const [i, { name, document }] of documents.entries()) {
    onProgress({ done: i, total, currentName: name });
    await yieldToBrowser();
    signal.throwIfAborted();
    const bytes = await render(document.definition);
    signal.throwIfAborted();
    files.push({ name: names[i], bytes });
  }

  onProgress({ done: total, total, currentName: null });
  return files;
};
