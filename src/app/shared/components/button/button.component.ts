import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { TranslatePipe } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinner } from '@angular/material/progress-spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'danger';
export type ButtonPhoneWidth = 'full' | 'auto';

@Component({
  selector: 'app-button',
  imports: [MatButton, TranslatePipe, MatIcon, MatProgressSpinner],
  templateUrl: './button.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './button.component.scss',
  host: { '[class.phone-full]': "phoneWidth() === 'full'" },
})
export class ButtonComponent {
  translateKey = input.required<string>();
  /** Values for the label's `{{ }}` placeholders, e.g. `{ count: 3 }`. */
  translateParams = input<Record<string, unknown>>();
  type = input<string>('text');
  icon = input<string>();
  disabled = input<boolean>(false);

  /**
   * Shows a spinner in place of the icon and marks the button `aria-busy`. The caller still owns
   * `disabled` and the label, so a running action reads e.g. "Connecting…" and cannot be re-clicked.
   */
  loading = input<boolean>(false);

  /** Only when the visible label alone is ambiguous, e.g. one "Delete" per row. Start it with that label. */
  ariaLabel = input<string>();

  /** The id of an element that explains the button, e.g. why it is disabled. */
  ariaDescribedBy = input<string>();

  /**
   * `primary` is the page's main action (dark fill). `secondary` is a repeated in-form action such as
   * adding a row — deliberately lower emphasis so it does not compete with the submit button.
   * `danger` is destructive (remove a row).
   */
  variant = input<ButtonVariant>('primary');

  /**
   * Below 640 px only. `full` fills the container, so a group of buttons stacks one under another.
   * `auto` keeps the label's width, for a button beside a heading or in a bar.
   */
  phoneWidth = input<ButtonPhoneWidth>('full');

  clicked = output();

  public emitClicked(): void {
    this.clicked.emit();
  }
}
