import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  InjectionToken,
  Signal,
  signal,
  WritableSignal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { CambridgeGroup, CollectedGroupPdfs } from '../cambridge-group';
import { GroupPdfDocument } from '../../../model/cambridge-import.interface';
import { RenderPdfBytes, RenderProgress, renderPdfs, renderWithPdfMake } from '../group-pdf-renderer';
import { PdfFile, zipPdfs } from '../../../helper/cambridge/group-pdf/zip-pdfs';
import { zipFileName } from '../../../helper/cambridge/group-pdf/pdf-file-names';
import { saveFile } from '../../../helper/cambridge/group-pdf/save-file';
import { pluralForm } from '../../../helper/cambridge/group-pdf/plural-form';
import { ButtonComponent } from '../../../shared/components/button/button.component';
import { SegmentComponent } from '../../../shared/components/form/segment/segment.component';
import { SelectOptions } from '../../../shared/components/form/select/select-options';
import { LanguageService } from '../../../shared/services/language.service';

/** What the dialog is given: the group, whose `collectPdfs()` is the only way to the definitions. */
export interface CambridgeGroupDownloadData {
  group: CambridgeGroup;
}

/** How the PDFs are downloaded: one ZIP, or one file each. */
export type DownloadFormat = 'zip' | 'files';

export type DownloadState = 'confirm' | 'running' | 'done' | 'cancelled' | 'failed';

/** Turns a definition into PDF bytes; specs replace pdfmake with a fake. */
export const RENDER_PDF_BYTES = new InjectionToken<RenderPdfBytes>('RENDER_PDF_BYTES', {
  providedIn: 'root',
  factory: () => renderWithPdfMake,
});

/** Downloads a blob under a name; specs replace it so no file is saved. */
export const SAVE_FILE = new InjectionToken<(blob: Blob, name: string) => void>('SAVE_FILE', {
  providedIn: 'root',
  factory: () => saveFile,
});

/** What the "done" state offers: the files and, for a ZIP, the one archive. */
interface DownloadResult {
  format: DownloadFormat;
  files: PdfFile[];
  zip: Uint8Array | null;
  /** Bytes of what the click downloads. */
  size: number;
}

const FORMAT_OPTIONS: SelectOptions<string>[] = [
  { label: 'cambridgeGroup.download.format.zip', value: 'zip' },
  { label: 'cambridgeGroup.download.format.files', value: 'files' },
];

const isAbort = (error: unknown): boolean => error instanceof DOMException && error.name === 'AbortError';

/**
 * Downloads the PDFs of every student of a group who is not skipped (S-16), in three steps: confirm
 * (how many reports, and the format), running (one file after another, with progress and "Przerwij"),
 * done (the file card and the download). Rendering stopped by the teacher ends in `cancelled`, an
 * error in `failed`; both can start again.
 *
 * The PDFs are collected when the dialog opens: the dialog is modal, so nothing in the group can
 * change before "Generuj", and the counts it shows are those of the PDFs it will make. pdfmake writes
 * into a definition while it renders it, so a run after "Przerwij" or a failure collects fresh ones
 * instead of rendering the used definitions again. The download
 * runs only from the click in the done state, because iOS Safari drops one without a user gesture.
 * Escape and the backdrop do not close the dialog while it renders; closing it otherwise (navigation)
 * aborts the run.
 */
@Component({
  selector: 'app-cambridge-group-download',
  imports: [ReactiveFormsModule, TranslatePipe, MatIcon, ButtonComponent, SegmentComponent],
  templateUrl: './cambridge-group-download.component.html',
  styleUrl: './cambridge-group-download.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CambridgeGroupDownloadComponent {
  private readonly data: CambridgeGroupDownloadData = inject<CambridgeGroupDownloadData>(MAT_DIALOG_DATA);
  private readonly dialogRef: MatDialogRef<CambridgeGroupDownloadComponent> = inject(MatDialogRef);
  private readonly render: RenderPdfBytes = inject(RENDER_PDF_BYTES);
  private readonly save: (blob: Blob, name: string) => void = inject(SAVE_FILE);
  private readonly language = inject(LanguageService).current;

  protected readonly formatOptions: SelectOptions<string>[] = FORMAT_OPTIONS;
  protected readonly formatControl: FormControl<string> = new FormControl<string>('zip', { nonNullable: true });

  protected readonly state: WritableSignal<DownloadState> = signal<DownloadState>('confirm');
  protected readonly progress: WritableSignal<RenderProgress | null> = signal<RenderProgress | null>(null);
  protected readonly result: WritableSignal<DownloadResult | null> = signal<DownloadResult | null>(null);
  /** The student whose PDF failed, for the failed state. */
  protected readonly failedName: WritableSignal<string> = signal('');

  /** False once a run has rendered the definitions collected at opening. */
  private collectedUnused = true;
  private readonly collected: CollectedGroupPdfs = this.collectOrFail();
  private controller: AbortController | null = null;

  protected readonly pdfCount: number = this.collected.documents.length;

  /** The confirm lines, each a translate key and a count; a line with 0 is left out. */
  protected readonly lines: { icon: string; key: string; count: number; muted: boolean }[] = this.countLines();

  protected readonly titleKey: Signal<string> = computed(() => {
    switch (this.state()) {
      case 'running':
        return 'cambridgeGroup.download.title.running';
      case 'done':
        return 'cambridgeGroup.download.title.done';
      case 'cancelled':
        return 'cambridgeGroup.download.title.cancelled';
      case 'failed':
        return 'cambridgeGroup.download.title.failed';
      default:
        return `cambridgeGroup.download.title.confirm.${pluralForm(this.pdfCount)}`;
    }
  });

  protected readonly startKey: string = `cambridgeGroup.download.start.${pluralForm(this.pdfCount)}`;

  protected readonly progressPercent: Signal<number> = computed(() => {
    const progress: RenderProgress | null = this.progress();

    return progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  });

  /** The ZIP's name, or "N osobnych plików PDF". */
  protected readonly zipName: string = zipFileName(this.data.group.fileName);

  protected readonly filesKey: Signal<string> = computed(
    () => `cambridgeGroup.download.files.${pluralForm(this.result()?.files.length ?? 0)}`
  );

  protected readonly downloadKey: Signal<string> = computed(() => {
    const result: DownloadResult | null = this.result();

    return result?.format === 'files'
      ? `cambridgeGroup.download.saveFiles.${pluralForm(result.files.length)}`
      : 'cambridgeGroup.download.saveZip';
  });

  /** The size of the download in MB, one decimal, written the way the current language writes it. */
  protected readonly sizeMb: Signal<string> = computed(() => {
    const size: number = this.result()?.size ?? 0;

    return new Intl.NumberFormat(this.language() === 'en' ? 'en-GB' : 'pl-PL', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(Math.max(size / (1024 * 1024), 0.1));
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.controller?.abort());
  }

  protected async generate(): Promise<void> {
    const format: DownloadFormat = this.formatControl.value === 'files' ? 'files' : 'zip';
    const controller = new AbortController();

    this.controller = controller;
    this.result.set(null);
    this.failedName.set('');
    this.state.set('running');
    this.dialogRef.disableClose = true;

    try {
      const documents: GroupPdfDocument[] = this.collectedUnused
        ? this.collected.documents
        : this.data.group.collectPdfs().documents;

      this.collectedUnused = false;
      this.progress.set({ done: 0, total: documents.length, currentName: documents[0]?.name ?? null });
      const files: PdfFile[] = await renderPdfs(
        documents,
        (progress: RenderProgress) => {
          this.progress.set(progress);
          this.failedName.set(progress.currentName ?? '');
        },
        controller.signal,
        this.render
      );
      const zip: Uint8Array | null = format === 'zip' ? zipPdfs(files) : null;
      const size: number = zip ? zip.length : files.reduce((sum: number, file: PdfFile) => sum + file.bytes.length, 0);

      this.result.set({ format, files, zip, size });
      this.state.set('done');
    } catch (error: unknown) {
      if (isAbort(error) || controller.signal.aborted) {
        this.state.set('cancelled');
      } else {
        console.error(error);
        this.state.set('failed');
      }
    } finally {
      this.controller = null;
      this.dialogRef.disableClose = false;
    }
  }

  protected stop(): void {
    this.controller?.abort();
  }

  /** Downloads the result; called only from the teacher's click. */
  protected download(): void {
    const result: DownloadResult | null = this.result();

    if (!result) {
      return;
    }

    if (result.zip) {
      this.save(new Blob([result.zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), this.zipName);

      return;
    }

    for (const file of result.files) {
      this.save(new Blob([file.bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), file.name);
    }
  }

  protected close(): void {
    this.dialogRef.close();
  }

  /** The PDFs to make; when a student's PDF cannot even be built, the dialog opens in `failed`. */
  private collectOrFail(): CollectedGroupPdfs {
    try {
      return this.data.group.collectPdfs();
    } catch (error: unknown) {
      console.error(error);
      this.collectedUnused = false;
      this.state.set('failed');

      return { documents: [], unnamed: [] };
    }
  }

  private countLines(): { icon: string; key: string; count: number; muted: boolean }[] {
    const reviewed: ReadonlySet<number> = this.data.group.reviewed();
    const documents: GroupPdfDocument[] = this.collected.documents;
    const reviewedCount: number = documents.filter((document: GroupPdfDocument) =>
      reviewed.has(document.index)
    ).length;

    return [
      { icon: 'check_circle', key: 'cambridgeGroup.download.lines.reviewed', count: reviewedCount, muted: false },
      {
        icon: 'radio_button_unchecked',
        key: 'cambridgeGroup.download.lines.toReview',
        count: documents.length - reviewedCount,
        muted: true,
      },
      {
        icon: 'block',
        key: 'cambridgeGroup.download.lines.skipped',
        count: this.data.group.skipped().size,
        muted: true,
      },
      {
        icon: 'person_off',
        key: 'cambridgeGroup.download.lines.unnamed',
        count: this.collected.unnamed.length,
        muted: true,
      },
    ].filter((line) => line.count > 0);
  }
}
