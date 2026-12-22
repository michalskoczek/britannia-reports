import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  model,
  Signal,
  signal,
  untracked,
  WritableSignal,
} from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatTooltip } from '@angular/material/tooltip';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TranslatePipe } from '@ngx-translate/core';
import { PDF_PREVIEW_RENDERER, PdfPreviewRenderer } from './pdf-preview-renderer';

/** How long the teacher has to stop typing before the preview renders again. */
export const PREVIEW_DEBOUNCE_MS = 500;

/**
 * How long a new page stays under the old one after its iframe's `load`. The viewer draws the page, and
 * Edge then fits it to the column, well after `load`, and gives no signal when it is done.
 */
export const PREVIEW_SWAP_MS = 500;

/** How long the old page stays under the new one after the swap. */
export const PREVIEW_REMOVE_MS = 250;

/** Asks the browser's own viewer (Chrome, Edge) for a bare page fitted to the column; others ignore it. */
const VIEWER_PARAMS = '#toolbar=0&navpanes=0&view=FitH';

type RenderState = 'idle' | 'refreshing' | 'failed';
type PreviewStatus = RenderState | 'loading';

/** One rendered version of the report in its own iframe. */
interface PreviewFrame {
  /** The number of the render that made it. */
  readonly id: number;
  readonly url: string;
  readonly src: SafeResourceUrl;
  /** The browser has had time to draw it. */
  readonly ready: boolean;
}

/**
 * The live PDF preview column: the report's `pdfmake` definition drawn by the browser's own PDF viewer
 * in an iframe, about a second after the teacher stops typing. Collapsed, a 56 px rail that opens it
 * again; nothing renders while collapsed.
 *
 * Every render gets its own iframe and blob URL. It loads under the page on screen and goes on top once
 * the browser has drawn it, so the page changes without a flash; then the older ones are removed and
 * their URLs revoked. A slower, earlier render that finishes late is dropped.
 */
@Component({
  selector: 'app-pdf-preview',
  imports: [MatIcon, MatProgressSpinner, MatTooltip, TranslatePipe],
  templateUrl: './pdf-preview.component.html',
  styleUrl: './pdf-preview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfPreviewComponent {
  /** The report's definition; `null` while it has nothing to show. */
  public readonly definition = input.required<unknown | null>();

  /** Collapsed until the teacher opens it; the shell holds it and keeps the teacher's choice. */
  public readonly collapsed = model<boolean>(true);

  private readonly renderer: PdfPreviewRenderer = inject(PDF_PREVIEW_RENDERER);
  private readonly sanitizer: DomSanitizer = inject(DomSanitizer);

  /** Oldest first, and only ever appended to: moving an iframe in the DOM reloads it. */
  protected readonly frames: WritableSignal<readonly PreviewFrame[]> = signal<readonly PreviewFrame[]>([]);

  /** The page on top: the newest frame the browser has had time to draw. */
  protected readonly visibleId: Signal<number | null> = computed(
    () =>
      this.frames()
        .filter(({ ready }: PreviewFrame) => ready)
        .at(-1)?.id ?? null
  );

  protected readonly status: Signal<PreviewStatus> = computed(() => {
    const state: PreviewStatus = this.state();

    return state !== 'failed' && this.visibleId() === null && this.definition() !== null ? 'loading' : state;
  });

  private readonly state: WritableSignal<RenderState> = signal<RenderState>('idle');

  private renderTimer: ReturnType<typeof setTimeout> | undefined;
  /** One per frame: first the wait before it goes on top, then the wait before the older ones go. */
  private readonly frameTimers = new Map<number, ReturnType<typeof setTimeout>>();
  /** Bumped by every render, by collapsing and by destroy; a render that is no longer current is dropped. */
  private sequence = 0;

  public constructor() {
    effect(() => {
      const definition: unknown | null = this.definition();
      const collapsed: boolean = this.collapsed();

      untracked(() => {
        clearTimeout(this.renderTimer);

        if (collapsed) {
          this.suspend();
        } else if (definition !== null) {
          this.renderTimer = setTimeout(() => void this.render(definition), PREVIEW_DEBOUNCE_MS);
        }
      });
    });

    inject(DestroyRef).onDestroy(() => {
      this.sequence++;
      clearTimeout(this.renderTimer);
      this.keepFrames(() => false);
    });
  }

  /**
   * Starts the wait before the frame goes on top. A new iframe can fire `load` for `about:blank` before
   * its own, so every `load` starts the wait again.
   */
  protected scheduleSwap(id: number): void {
    this.setFrameTimer(id, () => this.swapTo(id), PREVIEW_SWAP_MS);
  }

  private swapTo(id: number): void {
    this.frames.update((frames: readonly PreviewFrame[]) =>
      frames.map((frame: PreviewFrame) => (frame.id === id ? { ...frame, ready: true } : frame))
    );

    if (id === this.sequence) {
      this.state.set('idle');
    }

    this.setFrameTimer(id, () => this.keepFrames((frame: PreviewFrame) => frame.id >= id), PREVIEW_REMOVE_MS);
  }

  private async render(definition: unknown): Promise<void> {
    const id: number = ++this.sequence;

    this.state.set('refreshing');
    this.dropStaleLoading();

    try {
      const blob: Blob = await this.renderer.blob(definition);

      if (id === this.sequence) {
        this.append(id, blob);
      }
    } catch {
      if (id === this.sequence) {
        this.state.set('failed');
      }
    }
  }

  /**
   * The newest frame still loading stays, or steady slow typing would never show an update; the ones
   * before it go, which also caps the list if `load` never fires. It runs before the render and not with
   * `append`: dropping and adding in one change detection makes `@for` move the frame that stays.
   */
  private dropStaleLoading(): void {
    const loadingId: number | undefined = this.frames()
      .filter(({ ready }: PreviewFrame) => !ready)
      .at(-1)?.id;

    this.keepFrames((frame: PreviewFrame) => frame.ready || frame.id === loadingId);
  }

  /** Adds the frame under the visible one. */
  private append(id: number, blob: Blob): void {
    const url: string = URL.createObjectURL(blob);
    const src: SafeResourceUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url + VIEWER_PARAMS);

    this.frames.update((frames: readonly PreviewFrame[]) => [...frames, { id, url, src, ready: false }]);
  }

  /**
   * Collapsing destroys the iframes, so the newest page is kept as not drawn: opening creates its iframe
   * again. A render still running is dropped, because opening always starts a new one.
   */
  private suspend(): void {
    const newestId: number | undefined = this.frames().at(-1)?.id;

    this.sequence++;
    this.state.set('idle');
    this.frameTimers.forEach((timer: ReturnType<typeof setTimeout>) => clearTimeout(timer));
    this.frameTimers.clear();
    this.keepFrames((frame: PreviewFrame) => frame.id === newestId);
    this.frames.update((frames: readonly PreviewFrame[]) =>
      frames.map((frame: PreviewFrame) => ({ ...frame, ready: false }))
    );
  }

  /** Removes the other frames with their timers and blob URLs. */
  private keepFrames(keep: (frame: PreviewFrame) => boolean): void {
    const removed: PreviewFrame[] = this.frames().filter((frame: PreviewFrame) => !keep(frame));

    removed.forEach(({ id, url }: PreviewFrame) => {
      clearTimeout(this.frameTimers.get(id));
      this.frameTimers.delete(id);
      URL.revokeObjectURL(url);
    });

    this.frames.update((frames: readonly PreviewFrame[]) => frames.filter(keep));
  }

  private setFrameTimer(id: number, callback: () => void, delay: number): void {
    clearTimeout(this.frameTimers.get(id));
    this.frameTimers.set(id, setTimeout(callback, delay));
  }
}
