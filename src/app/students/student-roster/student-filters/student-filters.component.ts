import { Component, input, model, ChangeDetectionStrategy } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { ClassCount } from '../../../helper/students/filter-students';

/** The roster's search field and class chips. Holds no state: the roster does the filtering. */
@Component({
  selector: 'app-student-filters',
  imports: [MatIcon, TranslatePipe],
  templateUrl: './student-filters.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './student-filters.component.scss',
})
export class StudentFiltersComponent {
  public readonly classes = input.required<readonly ClassCount[]>();
  public readonly total = input.required<number>();

  public readonly search = model.required<string>();
  /** `null` is "all". */
  public readonly studentClass = model.required<string | null>();

  protected onInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  /** Marked as handled, so the same Escape does not also close an open student form. */
  protected onEscape(event: Event): void {
    event.preventDefault();
    this.search.set('');
  }
}
