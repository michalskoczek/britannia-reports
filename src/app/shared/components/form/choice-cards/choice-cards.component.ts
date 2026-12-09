import { Component, computed, inject, input, output, Signal, signal, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, NgControl } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { SelectOptions } from '../select/select-options';

/** A card's option; `hint` is an optional second line under the label, a translate key like the label. */
export interface ChoiceCardOption extends SelectOptions<string> {
  hint?: string;
}

let nextId = 0;

/** One choice among a few longer options, each a card with a radio mark. Short options belong in `app-segment`. */
@Component({
  selector: 'app-choice-cards',
  imports: [TranslatePipe],
  templateUrl: './choice-cards.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './choice-cards.component.scss',
})
export class ChoiceCardsComponent implements ControlValueAccessor {
  public readonly options = input.required<ChoiceCardOption[]>();
  public readonly label = input<string>('');
  /** The accessible name when there is no visible `label`. */
  public readonly ariaLabel = input<string>('');
  /** ORed with the form control's own disabled state. */
  public readonly locked = input<boolean>(false);

  /**
   * Emits the chosen value on a user choice only, never on `writeValue` — like `app-select`'s
   * `selectionChange`, so a side effect can hang off it without firing during programmatic setup.
   */
  public readonly selectionChange = output<string>();

  protected readonly name: string = `app-choice-cards-${nextId++}`;
  protected readonly labelId: string = `${this.name}-label`;

  protected readonly value = signal<string | null>(null);
  private readonly controlDisabled = signal<boolean>(false);
  protected readonly isDisabled: Signal<boolean> = computed(() => this.locked() || this.controlDisabled());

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
    this.controlDisabled.set(isDisabled);
  }

  protected select(value: string): void {
    this.value.set(value);
    this.onChange(value);
    this.selectionChange.emit(value);
  }

  /** Moving between the cards of one group is not leaving the field. */
  protected onFocusOut(event: FocusEvent): void {
    const group = event.currentTarget as HTMLElement;

    if (!group.contains(event.relatedTarget as Node | null)) {
      this.onTouched();
    }
  }
}
