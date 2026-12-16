import { pdfMakePreviewRenderer } from './pdf-preview-renderer';

describe('pdfMakePreviewRenderer', () => {
  it('renders a PDF without changing the definition it was given', async () => {
    const definition: Record<string, unknown> = {
      content: [{ text: 'Raport', style: 'header' }, { table: { body: [['a', 'b']] } }],
      styles: { header: { fontSize: 14, bold: true } },
    };
    const before: string = JSON.stringify(definition);

    const blob: Blob = await pdfMakePreviewRenderer.blob(definition);

    expect(blob.type).toBe('application/pdf');
    expect(JSON.stringify(definition)).toBe(before);
  });
});
