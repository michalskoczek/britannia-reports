import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  inject,
  input,
  output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlContainer, FormArray, FormGroupDirective, ReactiveFormsModule } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';

import { ButtonComponent } from '../../shared/components/button/button.component';
import { DateComponent } from '../../shared/components/form/date/date.component';
import { InputTextComponent } from '../../shared/components/form/input-text/input-text.component';
import { SelectComponent } from '../../shared/components/form/select/select.component';
import { resultOfExam } from '../../shared/exams';
import { testCountKey } from '../../helper/cambridge/test-count-key';

/**
 * One skill card of the Cambridge exam-results section: the skill, its test count, "Add test", one
 * row per test of the `FormArray` named by `arrayName` (date, score in %, decision, delete) and, with
 * no test, an empty state that adds the first one.
 *
 * The array lives on the parent form, not here — `viewProviders` re-exposes the parent
 * `FormGroupDirective` as this view's `ControlContainer`, so `formArrayName` / `formGroupName`
 * resolve against the parent `FormGroup` exactly as they did when this markup was inline.
 * Add and remove are outputs rather than local mutations because the parent's `addNextExamTerm` /
 * `onRemoveExamTerm` are what the PDF-fidelity fixtures call, and the parent's row factory is what
 * dates a row today and wires its proposed decision.
 *
 * Rows also change from outside this card — the parent's exam-type reset, `addNextExamTerm` called by
 * a fixture or an import — with no input of this card changing. Under `OnPush` the card would keep
 * drawing the old rows, so it marks itself for check on every `valueChanges` of its array.
 */
@Component({
  selector: 'app-exam-term-rows',
  templateUrl: './exam-term-rows.component.html',
  styleUrl: './exam-term-rows.component.scss',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    MatIcon,
    ButtonComponent,
    DateComponent,
    InputTextComponent,
    SelectComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  viewProviders: [{ provide: ControlContainer, useExisting: FormGroupDirective }],
})
export class ExamTermRowsComponent implements OnInit {
  arrayName = input.required<string>();
  heading = input<string>('');

  addTerm = output<void>();
  removeTerm = output<number>();

  public readonly resultOfExam: string[] = resultOfExam;

  private readonly parentContainer = inject(ControlContainer);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  ngOnInit(): void {
    this.rows.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.changeDetector.markForCheck());
  }

  get rows(): FormArray {
    return this.parentContainer.control?.get(this.arrayName()) as FormArray;
  }

  /** Read in the template on each check: rows change through the parent's outputs and fixtures. */
  protected countKey(): string {
    return testCountKey(this.rows.length);
  }
}
