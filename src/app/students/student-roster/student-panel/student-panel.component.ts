import { A11yModule } from '@angular/cdk/a11y';
import { Component, ElementRef, inject, input, output, Signal, ChangeDetectionStrategy } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from '../../../shared/components/button/button.component';
import { LayoutService } from '../../../shared/services/layout.service';
import { StudentFormComponent, StudentFormControls } from '../../student-form/student-form.component';

/**
 * The frame around the roster's one student form: a side panel from 1024 px, a
 * dialog filling the screen under the top bar below. Same DOM, restyled by CSS.
 *
 * Saves nothing itself. The roster owns the form, the mode and the service calls.
 */
@Component({
  selector: 'app-student-panel',
  imports: [
    A11yModule,
    ReactiveFormsModule,
    MatIcon,
    MatIconButton,
    TranslatePipe,
    ButtonComponent,
    StudentFormComponent,
  ],
  templateUrl: './student-panel.component.html',
  styleUrl: './student-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'onEscape($event)' },
})
export class StudentPanelComponent {
  public readonly form = input.required<FormGroup<StudentFormControls>>();
  public readonly editing = input.required<boolean>();
  public readonly busy = input.required<boolean>();
  public readonly failureKey = input.required<string | null>();

  public readonly save = output<void>();
  public readonly dismiss = output<void>();

  protected readonly isDesktop: Signal<boolean> = inject(LayoutService).isDesktop;

  private readonly element: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  public focusFirstField(): void {
    this.element.querySelector('input')?.focus();
  }

  /**
   * On the document, because focus may be outside the panel on desktop. An open
   * select, menu or dialog prevents the default of its own Escape, and that one
   * must not close the form underneath.
   */
  protected onEscape(event: Event): void {
    if (!event.defaultPrevented && !this.busy()) {
      this.dismiss.emit();
    }
  }
}
