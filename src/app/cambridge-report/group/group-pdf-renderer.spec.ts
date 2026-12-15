import { GroupPdfDocument } from '../../model/cambridge-import.interface';
import { RenderProgress, renderPdfs, renderWithPdfMake } from './group-pdf-renderer';

const groupDocument = (index: number, name: string, fileName: string): GroupPdfDocument => ({
  index,
  name,
  document: { definition: { content: [name] }, fileName },
});

const documents = [
  groupDocument(0, 'Anna Nowak', 'Anna-Nowak_cambridge_report'),
  groupDocument(2, 'Jan Kot', 'Jan-Kot_cambridge_report'),
  groupDocument(3, 'Anna Nowak', 'Anna-Nowak_cambridge_report'),
];

/** A fake renderer: the bytes are the definition's text; every call is recorded. */
const fakeRender = (calls: unknown[]) => (definition: unknown) => {
  calls.push(definition);
  return Promise.resolve(new TextEncoder().encode(JSON.stringify(definition)));
};

describe('renderPdfs', () => {
  it('renders every document in order, with names unique inside the download', async () => {
    const calls: unknown[] = [];

    const files = await renderPdfs(documents, () => undefined, new AbortController().signal, fakeRender(calls));

    expect(calls).toEqual(documents.map(({ document }) => document.definition));
    expect(files.map(({ name }) => name)).toEqual([
      'Anna-Nowak_cambridge_report.pdf',
      'Jan-Kot_cambridge_report.pdf',
      'Anna-Nowak_cambridge_report (2).pdf',
    ]);
    expect(new TextDecoder().decode(files[1].bytes)).toBe(JSON.stringify(documents[1].document.definition));
  });

  it('reports each file before making it, then the end', async () => {
    const progress: RenderProgress[] = [];
    const calls: unknown[] = [];
    const render = fakeRender(calls);

    await renderPdfs(
      documents,
      (step) => progress.push({ ...step }),
      new AbortController().signal,
      (definition) => {
        expect(progress.length).toBe(calls.length + 1);
        return render(definition);
      },
    );

    expect(progress).toEqual([
      { done: 0, total: 3, currentName: 'Anna Nowak' },
      { done: 1, total: 3, currentName: 'Jan Kot' },
      { done: 2, total: 3, currentName: 'Anna Nowak' },
      { done: 3, total: 3, currentName: null },
    ]);
  });

  it('yields a macrotask to the browser before each file', async () => {
    const calls: unknown[] = [];
    const render = fakeRender(calls);
    const timeouts = spyOn(window, 'setTimeout').and.callThrough();
    const yieldsBeforeEach: number[] = [];

    await renderPdfs(documents, () => undefined, new AbortController().signal, (definition) => {
      yieldsBeforeEach.push(timeouts.calls.count());
      return render(definition);
    });

    expect(yieldsBeforeEach).toEqual([1, 2, 3]);
  });

  it('stops before the next file once aborted and rejects with an AbortError', async () => {
    const controller = new AbortController();
    const calls: unknown[] = [];
    const render = fakeRender(calls);

    const run = renderPdfs(documents, () => undefined, controller.signal, (definition) => {
      controller.abort();
      return render(definition);
    });

    await expectAsync(run).toBeRejectedWith(jasmine.objectContaining({ name: 'AbortError' }));
    expect(calls.length).toBe(1);
  });

  it('starts nothing when aborted before the first file is made', async () => {
    const controller = new AbortController();
    const calls: unknown[] = [];

    const run = renderPdfs(
      documents,
      () => controller.abort(),
      controller.signal,
      fakeRender(calls),
    );

    await expectAsync(run).toBeRejected();
    expect(calls).toEqual([]);
  });

  it('gives nothing for no documents and reports the end', async () => {
    const progress: RenderProgress[] = [];

    const files = await renderPdfs([], (step) => progress.push(step), new AbortController().signal);

    expect(files).toEqual([]);
    expect(progress).toEqual([{ done: 0, total: 0, currentName: null }]);
  });
});

describe('renderWithPdfMake', () => {
  it('turns a definition into the bytes of a PDF', async () => {
    const bytes = await renderWithPdfMake({ content: ['Anna Nowak'] });

    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe('%PDF');
  });
});
