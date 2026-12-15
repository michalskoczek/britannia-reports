import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  output,
  signal,
  viewChild,
  WritableSignal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from '../../../shared/components/button/button.component';
import { readCambridgeCsv } from '../../../helper/cambridge/csv/read-cambridge-csv';
import { decodeCsv } from '../../../helper/cambridge/csv/decode-csv';
import { CambridgeCsvResult, ImportedCambridgeStudent } from '../../../model/cambridge-import.interface';

/** A file the import read: its name and its students, at least one. */
export interface LoadedCambridgeFile {
  fileName: string;
  students: ImportedCambridgeStudent[];
}

/** A file the browser could not read at all, e.g. one removed after it was chosen. */
export const CSV_UNREADABLE_KEY = 'cambridgeGroup.error.unreadable';

/**
 * The third column of the Cambridge context strip (S-15): "Cała grupa z pliku CSV". The button opens
 * the browser's file picker; the chosen file is read here, in the browser, and never sent or stored.
 * A refused file shows its reason under the button and emits nothing, so the report stays as it was.
 */
@Component({
  selector: 'app-csv-upload',
  imports: [TranslatePipe, ButtonComponent],
  templateUrl: './csv-upload.component.html',
  styleUrl: './csv-upload.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CsvUploadComponent {
  public readonly loaded = output<LoadedCambridgeFile>();

  /** Why the last file was refused, as a translate key; `null` while there is nothing to say. */
  protected readonly errorKey: WritableSignal<string | null> = signal<string | null>(null);

  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  protected choose(): void {
    this.fileInput().nativeElement.click();
  }

  protected async onFileChosen(event: Event): Promise<void> {
    const input: HTMLInputElement = event.target as HTMLInputElement;
    const file: File | undefined = input.files?.[0];

    // Cleared, so choosing the same file again (after fixing it) fires `change` once more.
    input.value = '';

    if (file) {
      await this.read(file);
    }
  }

  /** Reads one file; public for the specs, which cannot drive the browser's file picker. */
  public async read(file: File): Promise<void> {
    let text: string;

    try {
      text = decodeCsv(await file.arrayBuffer());
    } catch {
      this.errorKey.set(CSV_UNREADABLE_KEY);
      return;
    }

    const result: CambridgeCsvResult = readCambridgeCsv(text);

    if (!result.ok) {
      this.errorKey.set(result.errorKey);
      return;
    }

    this.errorKey.set(null);
    this.loaded.emit({ fileName: file.name, students: result.students });
  }
}
