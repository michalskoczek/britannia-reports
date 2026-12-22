import { ComponentFixture, fakeAsync, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { translateTestingProviders } from '../../testing/translate-testing';
import { PdfPreviewComponent, PREVIEW_DEBOUNCE_MS, PREVIEW_REMOVE_MS, PREVIEW_SWAP_MS } from './pdf-preview.component';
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
  const frames = (): HTMLIFrameElement[] => [...element().querySelectorAll('iframe')];
  /** The blob URLs of the iframes on the sheet, oldest first. */
  const urls = (): string[] => frames().map(({ src }) => src.split('#')[0]);
  /** The blob URLs of the iframes the teacher can see and reach; never more than one. */
  const reachable = (): string[] =>
    frames()
      .filter((frame) => !frame.hasAttribute('inert') && frame.getAttribute('aria-hidden') !== 'true')
      .map(({ src }) => src.split('#')[0]);
  const spinner = (): Element | null => element().querySelector('mat-progress-spinner');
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

  const wait = (ms: number): void => {
    tick(ms);
    fixture.detectChanges();
  };

  /** The iframe has loaded; its page is drawn some time later. */
  const load = (url: string): void => {
    frames()
      .find(({ src }) => src.startsWith(url))!
      .dispatchEvent(new Event('load'));
    fixture.detectChanges();
  };

  /** Types a new version and lets it render, without loading its iframe. Returns its blob URL. */
  const type = (text: string): string => {
    setDefinition({ content: [text] });
    wait(PREVIEW_DEBOUNCE_MS);
    finish(renders.at(-1)!);

    return created.at(-1)!;
  };

  /** Types a new version while every frame but `visible` keeps loading, so none of them goes on top. */
  const typeWhileHiddenFramesLoad = (text: string, visible: string): string => {
    const loadHiddenFrames = (): void =>
      urls()
        .filter((url) => url !== visible)
        .forEach(load);

    setDefinition({ content: [text] });
    // Another `load` twice per render keeps every hidden frame waiting.
    wait(PREVIEW_DEBOUNCE_MS / 2);
    loadHiddenFrames();
    wait(PREVIEW_DEBOUNCE_MS / 2 - 1);
    loadHiddenFrames();
    wait(1);
    finish(renders.at(-1)!);

    return created.at(-1)!;
  };

  /** Types a new version and waits until it is the only one left. */
  const show = (text: string): string => {
    const url: string = type(text);

    load(url);
    wait(PREVIEW_SWAP_MS);
    wait(PREVIEW_REMOVE_MS);

    return url;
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
    expect(frames()).toEqual([]);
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

    finish(renders[0]);

    expect(frames().map(({ src }) => src)).toEqual([`${created[0]}#toolbar=0&navpanes=0&view=FitH`]);
    expect(frames()[0].title).toBe('pdfPreview.title');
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
    expect(urls()).toEqual([created[0]]);
  }));

  it('keeps the old page until the new one has had time to draw, then removes it', fakeAsync(() => {
    const first: string = show('one');
    const second: string = type('two');

    load(second);
    wait(PREVIEW_SWAP_MS - 1);

    expect(urls()).toEqual([first, second]);
    expect(reachable()).toEqual([first]);
    expect(status()).toBe('pdfPreview.refreshing');

    wait(1);

    expect(urls()).toEqual([first, second]);
    expect(reachable()).toEqual([second]);
    expect(frames().map((frame) => frame.classList.contains('frame-visible')))
      .withContext('the new page is on top')
      .toEqual([false, true]);
    expect(status()).toBe('');

    wait(PREVIEW_REMOVE_MS - 1);

    expect(revoked).toEqual([]);

    wait(1);

    expect(urls()).toEqual([second]);
    expect(revoked).toEqual([first]);
  }));

  it('starts the wait again on a second load, because the first can be about:blank', fakeAsync(() => {
    const first: string = show('one');
    const second: string = type('two');

    load(second);
    wait(PREVIEW_SWAP_MS - 1);
    load(second);
    wait(PREVIEW_SWAP_MS - 1);

    expect(reachable()).toEqual([first]);

    wait(1);

    expect(reachable()).toEqual([second]);

    tick(PREVIEW_REMOVE_MS);
  }));

  it('never puts an older page on top of a newer one', fakeAsync(() => {
    show('one');
    const second: string = type('two');
    const third: string = type('three');

    load(third);
    wait(PREVIEW_SWAP_MS - 1);
    load(second);
    wait(1);

    expect(reachable()).toEqual([third]);

    wait(PREVIEW_SWAP_MS + PREVIEW_REMOVE_MS);

    expect(urls()).toEqual([third]);
    expect(reachable()).toEqual([third]);
  }));

  it('still updates while the teacher types slowly without a stop', fakeAsync(() => {
    const first: string = show('one');
    const second: string = type('two');

    load(second);
    wait(100);

    const third: string = type('three');

    expect(reachable()).toEqual([second]);
    expect(status()).withContext('the latest version is not on screen yet').toBe('pdfPreview.refreshing');

    load(third);
    wait(PREVIEW_SWAP_MS + PREVIEW_REMOVE_MS);

    expect(revoked).toEqual([first, second]);
    expect(reachable()).toEqual([third]);
    expect(status()).toBe('');
  }));

  it('keeps at most three iframes when the new ones are never drawn', fakeAsync(() => {
    const first: string = show('one');

    ['two', 'three', 'four', 'five'].forEach((text: string) => typeWhileHiddenFramesLoad(text, first));

    expect(urls()).toEqual([first, created[3], created[4]]);
    expect(reachable()).toEqual([first]);
    expect(revoked).toEqual([created[1], created[2]]);

    fixture.destroy();
  }));

  it('never moves an iframe that is still loading, because moving it reloads it', fakeAsync(() => {
    const first: string = show('one');
    const second: string = typeWhileHiddenFramesLoad('two', first);
    const third: string = typeWhileHiddenFramesLoad('three', first);

    expect(urls()).toEqual([first, second, third]);

    const [, dropped, kept] = frames();
    const observer = new MutationObserver(() => undefined);

    observer.observe(element().querySelector('.sheet')!, { childList: true });
    const fourth: string = typeWhileHiddenFramesLoad('four', first);
    const removed: Node[] = observer.takeRecords().flatMap(({ removedNodes }) => [...removedNodes]);

    observer.disconnect();

    expect(urls()).toEqual([first, third, fourth]);
    expect(removed).toContain(dropped);
    expect(removed).not.toContain(kept);

    fixture.destroy();
  }));

  it('leaves one iframe and one blob URL after many updates, and none on destroy', fakeAsync(() => {
    ['a', 'ab', 'abc', 'abcd', 'abcde'].forEach(show);

    expect(created.length).toBe(5);
    expect(urls()).toEqual([created[4]]);
    expect(revoked).toEqual(created.slice(0, 4));

    fixture.destroy();

    expect(revoked).toEqual(created);
  }));

  it('covers the sheet with a loading state until the first page, and not on later updates', fakeAsync(() => {
    setDefinition({ content: ['one'] });

    expect(status()).toBe('pdfPreview.loading');
    expect(spinner()!.getAttribute('aria-hidden')).toBe('true');

    wait(PREVIEW_DEBOUNCE_MS);
    finish(renders[0]);
    load(created[0]);
    wait(PREVIEW_SWAP_MS - 1);

    expect(status()).toBe('pdfPreview.loading');
    expect(reachable()).toEqual([]);

    wait(1);

    expect(status()).toBe('');
    expect(spinner()).toBeNull();

    type('two');

    expect(status()).toBe('pdfPreview.refreshing');
    expect(spinner()).toBeNull();

    fixture.destroy();
  }));

  it('shows no loading state when there is nothing to render', () => {
    setDefinition(null);

    expect(status()).toBe('');
    expect(spinner()).toBeNull();
  });

  it('says so when rendering fails, and recovers on the next definition', fakeAsync(() => {
    setDefinition({ content: ['bad'] });
    tick(PREVIEW_DEBOUNCE_MS);
    renders[0].reject(new Error('pdfmake'));
    flushMicrotasks();
    fixture.detectChanges();

    expect(status()).toBe('pdfPreview.failed');
    expect(spinner()).toBeNull();

    const good: string = show('good');

    expect(status()).toBe('');
    expect(reachable()).toEqual([good]);
  }));

  it('collapses to a rail that renders nothing, and opens again', fakeAsync(() => {
    const first: string = show('a');

    const collapsedValues: boolean[] = [];
    fixture.componentInstance.collapsed.subscribe((value: boolean) => collapsedValues.push(value));

    element().querySelector<HTMLButtonElement>('button[aria-expanded="true"]')!.click();
    fixture.detectChanges();

    const rail: HTMLButtonElement = element().querySelector<HTMLButtonElement>('button.rail')!;

    expect(collapsedValues).toEqual([true]);
    expect(frames()).toEqual([]);
    expect(rail.getAttribute('aria-label')).toBe('pdfPreview.expand');

    setDefinition({ content: ['ab'] });
    tick(PREVIEW_DEBOUNCE_MS);

    expect(renders.length).toBe(1);

    rail.click();
    fixture.detectChanges();

    expect(collapsedValues).toEqual([true, false]);
    expect(urls()).toEqual([first]);
    expect(reachable()).withContext('the iframe is new, so its page is not drawn yet').toEqual([]);
    expect(status()).toBe('pdfPreview.loading');

    load(first);
    wait(PREVIEW_DEBOUNCE_MS);

    expect(reachable()).toEqual([first]);

    expect(renders.map(({ definition }) => definition)).toEqual([{ content: ['a'] }, { content: ['ab'] }]);
    finish(renders[1]);
    load(created[1]);
    wait(PREVIEW_SWAP_MS + PREVIEW_REMOVE_MS);

    expect(urls()).toEqual([created[1]]);
  }));

  it('keeps only the newest page when it collapses during an update, and drops a running render', fakeAsync(() => {
    const first: string = show('one');
    const second: string = type('two');

    load(second);
    setDefinition({ content: ['three'] });
    wait(PREVIEW_DEBOUNCE_MS - 1);
    fixture.componentRef.setInput('collapsed', true);
    fixture.detectChanges();

    expect(revoked).toEqual([first]);

    fixture.componentRef.setInput('collapsed', false);
    fixture.detectChanges();
    wait(PREVIEW_DEBOUNCE_MS);
    fixture.componentRef.setInput('collapsed', true);
    fixture.detectChanges();
    finish(renders.at(-1)!);

    expect(created).toEqual([first, second]);

    fixture.destroy();

    expect(revoked).toEqual([first, second]);
  }));

  it('releases a frame that is still loading when it is destroyed', fakeAsync(() => {
    show('one');
    load(type('two'));
    fixture.destroy();

    expect(revoked).toEqual(created);
  }));

  it('starts no render after it is destroyed', fakeAsync(() => {
    setDefinition({ content: ['a'] });
    fixture.destroy();
    tick(PREVIEW_DEBOUNCE_MS);

    expect(renders).toEqual([]);
  }));
});
