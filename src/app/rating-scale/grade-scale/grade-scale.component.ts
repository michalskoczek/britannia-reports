import { Component, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { ELEMENT_DATA, TableElement } from '../table-elements';

/**
 * The percent → mark table a teacher reads while marking. Two homes: on its own
 * under the report types in the expanded side panel (`inline`), and in a dialog
 * opened by `GradeScaleOpener` everywhere the panel has no room for it.
 */
@Component({
  selector: 'app-grade-scale',
  imports: [MatIcon, TranslatePipe],
  templateUrl: './grade-scale.component.html',
  styleUrl: './grade-scale.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.inline]': 'inline()' },
})
export class GradeScaleComponent {
  /** Always on screen in the side panel: a card without a close button. */
  public readonly inline = input<boolean>(false);

  private readonly dialogRef: MatDialogRef<GradeScaleComponent> | null = inject(MatDialogRef, { optional: true });

  protected readonly rows: readonly TableElement[] = ELEMENT_DATA;

  protected close(): void {
    this.dialogRef?.close();
  }
}
