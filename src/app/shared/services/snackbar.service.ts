import { inject, Service } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SnackbarMessage, SnackbarType } from '../components/snackbar/snackbar-message';
import { SnackbarComponent } from '../components/snackbar/snackbar.component';

/** How long each type stays; 0 means until the teacher closes it. */
const DURATION_MS: Readonly<Record<SnackbarType, number>> = {
  success: 5000,
  info: 5000,
  warning: 8000,
  error: 0,
};

/**
 * Shows the outcome of an action. The only code that calls `MatSnackBar`: the type alone decides how
 * long the message stays and how it is announced. A new message replaces the one on screen.
 */
@Service()
export class SnackbarService {
  private readonly snackBar: MatSnackBar = inject(MatSnackBar);

  public show(message: SnackbarMessage): void {
    this.snackBar.openFromComponent(SnackbarComponent, {
      data: message,
      duration: DURATION_MS[message.type],
      politeness: message.type === 'error' ? 'assertive' : 'polite',
      panelClass: 'app-snackbar-panel',
    });
  }
}
