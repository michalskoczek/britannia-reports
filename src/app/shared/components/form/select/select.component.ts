import { Component, computed, inject, input, OnDestroy, OnInit, output, ChangeDetectionStrategy } from '@angular/core';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatOption, MatOptionSelectionChange, ErrorStateMatcher } from '@angular/material/core';
import { MatSelect } from '@angular/material/select';
import { TranslatePipe } from '@ngx-translate/core';
import { ControlValueAccessor, FormControl, NgControl, ReactiveFormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';
import { SelectOptions } from './select-options';

/**
 * `outline` is the form field every report uses. `plain` is a bare dropdown without the field's
 * outline, label or error line — the value in bold with an arrow, as in a report's context strip,
 * where a small heading above says what the list is. Its accessible name is `label`.
 */
export type SelectAppearance = 'outline' | 'plain';

class ParentErrorStateMatcher implements ErrorStateMatcher {
  constructor(private readonly ngControlRef: () => NgControl | null) {}

  isErrorState(): boolean {
    const parent = this.ngControlRef()?.control;
    return !!(parent && parent.invalid && (parent.touched || parent.dirty));
  }
}

@Component({
  selector: 'app-select',
  imports: [MatFormField, MatError, MatLabel, MatOption, MatSelect, TranslatePipe, ReactiveFormsModule],
  templateUrl: './select.component.html',
  styleUrl: './select.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.select--plain]': "appearance() === 'plain'" },
})
export class SelectComponent implements ControlValueAccessor, OnInit, OnDestroy {
  label = input<string>('set label');
  placeholder = input<string>('selectValue');
  required = input<boolean>(false);
  errorMessage = input<string>('error.fieldIsRequired');
  multiple = input<boolean>(false);
  appearance = input<SelectAppearance>('outline');

  /**
   * Accepts either `{ label, value }` options or a flat list of strings. The three older report forms
   * carry plain `string[]` lists (teachers, courses, books, exam types); normalizing here keeps them
   * from having to map in every consumer.
   */
  itemList = input.required<SelectOptions<any>[] | string[]>();

  protected readonly options = computed<SelectOptions<any>[]>(() =>
    this.itemList().map((item) => (typeof item === 'string' ? { label: item, value: item } : item))
  );

  /**
   * Emits when the user picks a different option. Deliberately mirrors `mat-select`'s own
   * `selectionChange` rather than the control's `valueChanges`: it stays silent on `patchValue`, so a
   * consumer can hang a side effect off a user choice without it firing during programmatic setup.
   */
  selectionChange = output<any>();

  /**
   * Emits the value of every option the user picks, also the one already selected — `selectionChange`
   * stays silent then. For a dropdown whose choice is an action that may be repeated (applying a
   * template again). Silent on programmatic writes, like `selectionChange`.
   */
  optionPicked = output<any>();

  public readonly ngControl = inject(NgControl, { self: true, optional: true });

  protected readonly control = new FormControl<any>(null);
  protected readonly errorStateMatcher: ErrorStateMatcher;

  private readonly destroy$ = new Subject<void>();
  private onChange: (value: any) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    if (this.ngControl) {
      this.ngControl.valueAccessor = this;
    }
    this.errorStateMatcher = new ParentErrorStateMatcher(() => this.ngControl);
  }

  ngOnInit(): void {
    this.control.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((value) => this.onChange(value));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  writeValue(value: any): void {
    this.control.setValue(value, { emitEvent: false });
  }

  registerOnChange(fn: (value: any) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    if (isDisabled) {
      this.control.disable({ emitEvent: false });
    } else {
      this.control.enable({ emitEvent: false });
    }
  }

  /** A pick also deselects the previous option, which reports itself as user input too; only the picked one counts. */
  protected onOptionSelection(event: MatOptionSelectionChange<any>): void {
    if (event.isUserInput && event.source.selected) {
      this.optionPicked.emit(event.source.value);
    }
  }

  protected onClosed(): void {
    this.onTouched();
  }
}
