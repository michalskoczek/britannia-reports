import { InjectionToken } from '@angular/core';
// @ts-expect-error pdfmake
import pdfMake from 'pdfmake/build/pdfmake';
// @ts-expect-error pdfFonts
import pdfFonts from 'pdfmake/build/vfs_fonts';

pdfMake.vfs = pdfFonts.vfs;

/** The only place the PDF preview calls pdfmake, so specs can pass a fake and never render a real PDF. */
export interface PdfPreviewRenderer {
  /** The PDF of `definition`, for the preview column. */
  blob(definition: unknown): Promise<Blob>;

  /**
   * Opens the PDF of `definition` in a new browser tab. Call it inside the click: pdfmake opens the
   * window synchronously, before it renders, which is what popup blockers allow.
   */
  open(definition: unknown): Promise<void>;
}

interface PdfMakeBrowserModule {
  createPdf(definition: unknown): { getBlob(): Promise<Blob>; open(): Promise<void> };
}

/**
 * The real renderer: the same `createPdf` the "Generuj PDF" download uses. pdfmake writes layout fields
 * into the definition it is given, and a report's definition is a cached signal value that the preview
 * may render more than once, so pdfmake always gets a copy. Definitions are plain data.
 */
export const pdfMakePreviewRenderer: PdfPreviewRenderer = {
  blob: async (definition: unknown): Promise<Blob> =>
    (pdfMake as PdfMakeBrowserModule).createPdf(structuredClone(definition)).getBlob(),
  open: async (definition: unknown): Promise<void> =>
    (pdfMake as PdfMakeBrowserModule).createPdf(structuredClone(definition)).open(),
};

export const PDF_PREVIEW_RENDERER: InjectionToken<PdfPreviewRenderer> = new InjectionToken<PdfPreviewRenderer>(
  'PdfPreviewRenderer',
  { providedIn: 'root', factory: (): PdfPreviewRenderer => pdfMakePreviewRenderer },
);
