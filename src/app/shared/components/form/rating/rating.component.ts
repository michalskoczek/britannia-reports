import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  Signal,
  signal,
  WritableSignal,
} from '@angular/core';
import { AbstractControl, ControlValueAccessor, NgControl } from '@angular/forms';
import { startWith, Subscription } from 'rxjs';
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
  changeDetection: ChangeDetectionStrategy.OnPush,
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

  /**
   * Like `app-select`: only after the teacher touched or changed it, so a blank form is not all red.
   * A signal fed by the control's `events`, because the control's status is not one and `OnPush`
   * would not see a status or touched change made outside this component.
   */
  protected readonly isError: WritableSignal<boolean> = signal(false);

  private readonly ngControl = inject(NgControl, { self: true, optional: true });
  private readonly destroyRef: DestroyRef = inject(DestroyRef);
  private controlEvents: Subscription | null = null;

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    if (this.ngControl) {
      this.ngControl.valueAccessor = this;
    }

    this.destroyRef.onDestroy(() => this.controlEvents?.unsubscribe());
  }

  public writeValue(value: string | null): void {
    this.value.set(value);
  }

  public registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
    // Called once the forms directive has its control, and again if it gets another one.
    this.watchControl(this.ngControl?.control ?? null);
  }

  public registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  public setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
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

  private watchControl(control: AbstractControl | null): void {
    this.controlEvents?.unsubscribe();
    this.controlEvents = null;

    if (control === null) {
      this.isError.set(false);

      return;
    }

    this.controlEvents = control.events
      .pipe(startWith(null))
      .subscribe(() => this.isError.set(control.invalid && (control.touched || control.dirty)));
  }
}
