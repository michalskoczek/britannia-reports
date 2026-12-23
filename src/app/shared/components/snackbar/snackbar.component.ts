import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MAT_SNACK_BAR_DATA, MatSnackBarRef } from '@angular/material/snack-bar';
import { TranslatePipe } from '@ngx-translate/core';
import { SnackbarMessage, SnackbarType } from './snackbar-message';

const ICONS: Readonly<Record<SnackbarType, string>> = {
  success: 'check',
  info: 'info',
  warning: 'warning',
  error: 'priority_high',
};

/**
 * The look of every outcome message. Opened only by `SnackbarService`. The close button is the only
 * button on purpose (owner decision 2026-12-22), so there is no input for an action.
 */
@Component({
  selector: 'app-snackbar',
  imports: [MatIcon, TranslatePipe],
  templateUrl: './snackbar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './snackbar.component.scss',
})
export class SnackbarComponent {
  protected readonly message: SnackbarMessage = inject<SnackbarMessage>(MAT_SNACK_BAR_DATA);
  protected readonly icon: string = ICONS[this.message.type];

  private readonly snackBarRef: MatSnackBarRef<SnackbarComponent> =
    inject<MatSnackBarRef<SnackbarComponent>>(MatSnackBarRef);

  protected close(): void {
    this.snackBarRef.dismiss();
  }
}
