import { Component, inject, signal, WritableSignal, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { InputTextComponent } from '../../shared/components/form/input-text/input-text.component';

/**
 * What the dialog is given: the save itself, so the dialog can stay open on a refusal.
 *
 * `save` resolves to `null` when the template was saved, or to a translate key that says why not
 * (empty, duplicate or a failed write) — the dialog shows it under the field and waits.
 * `initialName` prefills the field and `titleKey` replaces the "Save as template" title; the
 * Templates page's "Duplicate" passes both. `leadKey` says what a template of the report at hand
 * keeps; the template panel passes its kind's.
 */
export interface TemplateNameDialogData {
  save: (name: string) => Promise<string | null>;
  initialName?: string;
  titleKey?: string;
  leadKey?: string;
}

const DEFAULT_TITLE_KEY = 'templates.saveDialog.title';
const DEFAULT_LEAD_KEY = 'templates.saveDialog.lead.semester';

/**
 * The template name field, and the save the caller hands in: "Save as template" in the template
 * panel, and "Duplicate" on the Templates page.
 *
 * Closes with `true` after a save and with nothing on cancel. A refused name keeps it open with the
 * reason, cleared as soon as the name changes. The field sits in the dialog's own `<form>`, so Enter
 * saves the template — it is outside the report's form, whose submit downloads a PDF.
 */
@Component({
  selector: 'app-template-name-dialog',
  templateUrl: './template-name-dialog.component.html',
  styleUrl: './template-name-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    InputTextComponent,
    ButtonComponent,
  ],
})
export class TemplateNameDialogComponent {
  private readonly data: TemplateNameDialogData = inject<TemplateNameDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef: MatDialogRef<TemplateNameDialogComponent, boolean> = inject(MatDialogRef);

  protected readonly nameControl: FormControl<string> = new FormControl<string>(this.data.initialName ?? '', {
    nonNullable: true,
  });

  protected readonly titleKey: string = this.data.titleKey ?? DEFAULT_TITLE_KEY;

  protected readonly leadKey: string = this.data.leadKey ?? DEFAULT_LEAD_KEY;

  /** Why the name was refused, as a translate key. Cleared as soon as it changes. */
  protected readonly failureKey: WritableSignal<string | null> = signal<string | null>(null);

  protected readonly saving: WritableSignal<boolean> = signal(false);

  constructor() {
    this.nameControl.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.failureKey.set(null));
  }

  /** A plain `<form>` (no form directive on it), so the browser's own submit is stopped here. */
  protected onSubmit(event: Event): void {
    event.preventDefault();

    void this.submit();
  }

  private async submit(): Promise<void> {
    // Enter reaches this method directly and would not see the disabled button.
    if (this.saving()) {
      return;
    }

    this.saving.set(true);
    // Escape and a backdrop click would close the dialog mid-save, and a refusal arriving after that
    // would reach no one. Cancel is disabled for the same reason.
    this.dialogRef.disableClose = true;

    try {
      const failureKey: string | null = await this.data.save(this.nameControl.value);

      if (failureKey === null) {
        this.dialogRef.close(true);

        return;
      }

      this.failureKey.set(failureKey);
    } finally {
      this.saving.set(false);
      this.dialogRef.disableClose = false;
    }
  }

  protected cancel(): void {
    this.dialogRef.close();
  }
}
