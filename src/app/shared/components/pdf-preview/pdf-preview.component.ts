import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  model,
  signal,
  untracked,
  WritableSignal,
} from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { TranslatePipe } from '@ngx-translate/core';
import { PDF_PREVIEW_RENDERER, PdfPreviewRenderer } from './pdf-preview-renderer';

/** How long the teacher has to stop typing before the preview renders again. */
export const PREVIEW_DEBOUNCE_MS = 500;

/** Asks the browser's own viewer (Chrome, Edge) for a bare page fitted to the column; others ignore it. */
const VIEWER_PARAMS = '#toolbar=0&navpanes=0&view=FitH';

type PreviewState = 'idle' | 'refreshing' | 'failed';

/**
 * The live PDF preview column: the report's `pdfmake` definition drawn by the browser's own PDF viewer
 * in an iframe, about half a second after the teacher stops typing. Collapsed, a 56 px rail that opens
 * it again; nothing renders while collapsed.
 *
 * Every render makes a blob URL. The one on screen stays until the iframe has loaded its successor,
 * then it is revoked; the last one goes on destroy. Only the latest definition is shown: a slower,
 * earlier render that finishes late is dropped.
 */
@Component({
  selector: 'app-pdf-preview',
  imports: [MatIcon, MatTooltip, TranslatePipe],
  templateUrl: './pdf-preview.component.html',
  styleUrl: './pdf-preview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdfPreviewComponent {
  /** The report's definition; `null` while it has nothing to show. */
  public readonly definition = input.required<unknown | null>();

  /** Collapsed until the teacher opens it; the shell holds it and keeps the teacher's choice. */
  public readonly collapsed = model<boolean>(true);

  protected readonly src: WritableSignal<SafeResourceUrl | null> = signal<SafeResourceUrl | null>(null);
  protected readonly state: WritableSignal<PreviewState> = signal<PreviewState>('idle');

  private readonly renderer: PdfPreviewRenderer = inject(PDF_PREVIEW_RENDERER);
  private readonly sanitizer: DomSanitizer = inject(DomSanitizer);

  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Bumped by every render and by destroy; a render whose number is no longer current is dropped. */
  private sequence = 0;
  private destroyed = false;
  /** The blob URL in the iframe now. */
  private liveUrl: string | null = null;
  /** Replaced blob URLs the iframe may still show until it has loaded the live one. */
  private retiredUrls: string[] = [];

  public constructor() {
    effect(() => {
      const definition: unknown | null = this.definition();
      const collapsed: boolean = this.collapsed();

      untracked(() => this.schedule(collapsed ? null : definition));
    });

    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.sequence++;
      clearTimeout(this.timer);
      [...this.retiredUrls, ...(this.liveUrl === null ? [] : [this.liveUrl])].forEach((url: string) =>
        URL.revokeObjectURL(url),
      );
      this.retiredUrls = [];
      this.liveUrl = null;
    });
  }

  /** The iframe shows the live URL now, so the ones it replaced can go. */
  protected onFrameLoad(): void {
    this.retiredUrls.forEach((url: string) => URL.revokeObjectURL(url));
    this.retiredUrls = [];
  }

  private schedule(definition: unknown | null): void {
    clearTimeout(this.timer);

    if (definition === null) {
      return;
    }

    this.timer = setTimeout(() => void this.render(definition), PREVIEW_DEBOUNCE_MS);
  }

  private async render(definition: unknown): Promise<void> {
    const sequence: number = ++this.sequence;

    this.state.set('refreshing');

    try {
      const blob: Blob = await this.renderer.blob(definition);

      if (sequence !== this.sequence || this.destroyed) {
        return;
      }

      if (this.liveUrl !== null) {
        this.retiredUrls.push(this.liveUrl);
      }

      this.liveUrl = URL.createObjectURL(blob);
      this.src.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.liveUrl + VIEWER_PARAMS));
      this.state.set('idle');
    } catch {
      if (sequence === this.sequence && !this.destroyed) {
        this.state.set('failed');
      }
    }
  }
}
