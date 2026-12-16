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

/** The real renderer: the same `createPdf` the "Generuj PDF" download uses. */
export const pdfMakePreviewRenderer: PdfPreviewRenderer = {
  blob: (definition: unknown): Promise<Blob> => (pdfMake as PdfMakeBrowserModule).createPdf(definition).getBlob(),
  open: (definition: unknown): Promise<void> => (pdfMake as PdfMakeBrowserModule).createPdf(definition).open(),
};

export const PDF_PREVIEW_RENDERER: InjectionToken<PdfPreviewRenderer> = new InjectionToken<PdfPreviewRenderer>(
  'PdfPreviewRenderer',
  { providedIn: 'root', factory: (): PdfPreviewRenderer => pdfMakePreviewRenderer },
);
