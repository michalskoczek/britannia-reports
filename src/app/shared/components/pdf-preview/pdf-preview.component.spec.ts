import { ComponentFixture, fakeAsync, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { translateTestingProviders } from '../../testing/translate-testing';
import { PdfPreviewComponent, PREVIEW_DEBOUNCE_MS } from './pdf-preview.component';
import { PDF_PREVIEW_RENDERER, PdfPreviewRenderer } from './pdf-preview-renderer';

/** A render the spec finishes by hand, so a slow earlier one can finish after a later one. */
interface PendingRender {
  definition: unknown;
  resolve: (blob: Blob) => void;
  reject: (error: Error) => void;
}

describe('PdfPreviewComponent', () => {
  let fixture: ComponentFixture<PdfPreviewComponent>;
  let renders: PendingRender[];
  let created: string[];
  let revoked: string[];

  const element = (): HTMLElement => fixture.nativeElement;
  const frame = (): HTMLIFrameElement | null => element().querySelector('iframe');
  const status = (): string => element().querySelector('[role="status"]')?.textContent?.trim() ?? '';

  /** Text, not a PDF: the iframe never starts the browser's PDF viewer in a spec. */
  const blobOf = (definition: unknown): Blob => new Blob([JSON.stringify(definition)], { type: 'text/plain' });

  const setDefinition = (definition: unknown | null): void => {
    fixture.componentRef.setInput('definition', definition);
    fixture.detectChanges();
  };

  const finish = (render: PendingRender): void => {
    render.resolve(blobOf(render.definition));
    flushMicrotasks();
    fixture.detectChanges();
  };

  beforeEach(() => {
    renders = [];
    created = [];
    revoked = [];

    const renderer: PdfPreviewRenderer = {
      blob: (definition: unknown) =>
        new Promise<Blob>((resolve, reject) => renders.push({ definition, resolve, reject })),
      open: () => Promise.resolve(),
    };

    const createObjectURL = URL.createObjectURL.bind(URL);
    spyOn(URL, 'createObjectURL').and.callFake((blob: Blob) => {
      const url: string = createObjectURL(blob);
      created.push(url);
      return url;
    });
    spyOn(URL, 'revokeObjectURL').and.callFake((url: string) => {
      revoked.push(url);
    });

    TestBed.configureTestingModule({
      imports: [PdfPreviewComponent],
      providers: [...translateTestingProviders, { provide: PDF_PREVIEW_RENDERER, useValue: renderer }],
    });

    fixture = TestBed.createComponent(PdfPreviewComponent);
    // Open, as the shell binds it once the teacher has opened it; the closed start has its own test.
    fixture.componentRef.setInput('collapsed', false);
  });

  it('starts as the rail and renders nothing while nothing opens it', fakeAsync(() => {
    fixture = TestBed.createComponent(PdfPreviewComponent);
    setDefinition({ content: ['a'] });
    tick(PREVIEW_DEBOUNCE_MS);

    expect(element().querySelector('button.rail')).not.toBeNull();
    expect(frame()).toBeNull();
    expect(renders.length).toBe(0);
  }));

  it('renders once the teacher stops typing, and only the last definition', fakeAsync(() => {
    setDefinition({ content: ['a'] });
    tick(PREVIEW_DEBOUNCE_MS - 1);
    setDefinition({ content: ['ab'] });
    tick(PREVIEW_DEBOUNCE_MS - 1);

    expect(renders).toEqual([]);

    tick(1);

    expect(renders.map(({ definition }) => definition)).toEqual([{ content: ['ab'] }]);
    fixture.detectChanges();
    expect(status()).toBe('pdfPreview.refreshing');

    finish(renders[0]);

    expect(frame()!.src).toBe(`${created[0]}#toolbar=0&navpanes=0&view=FitH`);
    expect(frame()!.title).toBe('pdfPreview.title');
    expect(status()).toBe('');
  }));

  it('renders a blank form too, but not a missing definition', fakeAsync(() => {
    setDefinition(null);
    tick(PREVIEW_DEBOUNCE_MS);

    expect(renders).toEqual([]);

    setDefinition({ content: [] });
    tick(PREVIEW_DEBOUNCE_MS);

    expect(renders.length).toBe(1);
  }));

  it('drops a slower earlier render that finishes after a later one', fakeAsync(() => {
    setDefinition({ content: ['old'] });
    tick(PREVIEW_DEBOUNCE_MS);
    setDefinition({ content: ['new'] });
    tick(PREVIEW_DEBOUNCE_MS);

    const [old, latest] = renders;

    finish(latest);
    finish(old);

    expect(created.length).toBe(1);
    expect(frame()!.src).toContain(created[0]);
  }));

  it('revokes the replaced URL once the iframe has loaded its successor, and the last one on destroy', fakeAsync(() => {
    setDefinition({ content: ['one'] });
    tick(PREVIEW_DEBOUNCE_MS);
    finish(renders[0]);

    setDefinition({ content: ['two'] });
    tick(PREVIEW_DEBOUNCE_MS);
    finish(renders[1]);

    const [first, second] = created;

    expect(revoked).not.toContain(second);

    frame()!.dispatchEvent(new Event('load'));

    expect(revoked).toContain(first);
    expect(revoked).not.toContain(second);

    fixture.destroy();

    expect(revoked).toContain(second);
  }));

  it('says so when rendering fails, and recovers on the next definition', fakeAsync(() => {
    setDefinition({ content: ['bad'] });
    tick(PREVIEW_DEBOUNCE_MS);
    renders[0].reject(new Error('pdfmake'));
    flushMicrotasks();
    fixture.detectChanges();

    expect(status()).toBe('pdfPreview.failed');

    setDefinition({ content: ['good'] });
    tick(PREVIEW_DEBOUNCE_MS);
    finish(renders[1]);

    expect(status()).toBe('');
    expect(frame()).not.toBeNull();
  }));

  it('collapses to a rail that renders nothing, and opens again', fakeAsync(() => {
    setDefinition({ content: ['a'] });
    tick(PREVIEW_DEBOUNCE_MS);
    finish(renders[0]);

    const collapsedValues: boolean[] = [];
    fixture.componentInstance.collapsed.subscribe((value: boolean) => collapsedValues.push(value));

    element().querySelector<HTMLButtonElement>('button[aria-expanded="true"]')!.click();
    fixture.detectChanges();

    const rail: HTMLButtonElement = element().querySelector<HTMLButtonElement>('button.rail')!;

    expect(collapsedValues).toEqual([true]);
    expect(frame()).toBeNull();
    expect(rail.getAttribute('aria-label')).toBe('pdfPreview.expand');

    setDefinition({ content: ['ab'] });
    tick(PREVIEW_DEBOUNCE_MS);

    expect(renders.length).toBe(1);

    rail.click();
    fixture.detectChanges();

    expect(collapsedValues).toEqual([true, false]);
    expect(frame()!.src).toContain(created[0]);

    tick(PREVIEW_DEBOUNCE_MS);

    expect(renders.map(({ definition }) => definition)).toEqual([{ content: ['a'] }, { content: ['ab'] }]);
    finish(renders[1]);
  }));

  it('starts no render after it is destroyed', fakeAsync(() => {
    setDefinition({ content: ['a'] });
    fixture.destroy();
    tick(PREVIEW_DEBOUNCE_MS);

    expect(renders).toEqual([]);
  }));
});
