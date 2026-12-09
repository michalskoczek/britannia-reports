import { Component, computed, inject, input, Signal, signal, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, NgControl } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { RatingOption } from './rating-option';

let nextId = 0;

/**
 * The mark translations read "5 – sentence…"; the score is already on the button, so the sentence
 * under the buttons drops it. Accepts an en dash or a hyphen.
 */
export function stripScorePrefix(text: string): string {
  return text.replace(/^\s*\d\s*[–-]\s*/, '');
}

/**
 * The sentence with its leading "X" — the student placeholder the PDF fills in — replaced by `name`.
 * Unchanged while `name` is blank. Display only: the control keeps the sentence with the "X".
 */
export function withStudentName(text: string, name: string): string {
  const trimmed: string = name.trim();

  return trimmed === '' ? text : text.replace(/^X(?=\s)/, trimmed);
}

/** One descriptive mark as a row of score buttons plus the chosen sentence. The control holds `option.value`. */
@Component({
  selector: 'app-rating',
  imports: [TranslatePipe],
  templateUrl: './rating.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './rating.component.scss',
})
export class RatingComponent implements ControlValueAccessor {
  public readonly options = input.required<RatingOption[]>();
  public readonly label = input<string>('');
  public readonly required = input<boolean>(false);
  public readonly errorMessage = input<string>('error.fieldIsRequired');
  /** Shown in place of the sentence's leading "X", as the PDF will print it. Display only. */
  public readonly studentName = input<string | null>('');

  protected readonly name: string = `app-rating-${nextId++}`;
  protected readonly labelId: string = `${this.name}-label`;
  protected readonly sentenceId: string = `${this.name}-sentence`;

  protected readonly value = signal<string | null>(null);
  protected readonly disabled = signal<boolean>(false);
  protected readonly stripScorePrefix = stripScorePrefix;
  protected readonly withStudentName = withStudentName;

  /** Undefined when the value matches no option, e.g. a blank form. */
  protected readonly selected: Signal<RatingOption | undefined> = computed(() =>
    this.options().find((option: RatingOption) => option.value === this.value())
  );

  private readonly ngControl = inject(NgControl, { self: true, optional: true });

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    if (this.ngControl) {
      this.ngControl.valueAccessor = this;
    }
  }

  public writeValue(value: string | null): void {
    this.value.set(value);
  }

  public registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  public registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  public setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  /**
   * Like `app-select`: only after the teacher touched or changed it, so a blank form is not all red.
   * Read on every change-detection pass because the control's status is not a signal.
   */
  protected isError(): boolean {
    const control = this.ngControl?.control;

    return !!control && control.invalid && (control.touched || control.dirty);
  }

  protected select(value: string): void {
    this.value.set(value);
    this.onChange(value);
  }

  /** Moving between the scores of one mark is not leaving the field. */
  protected onFocusOut(event: FocusEvent): void {
    const group = event.currentTarget as HTMLElement;

    if (!group.contains(event.relatedTarget as Node | null)) {
      this.onTouched();
    }
  }
}
