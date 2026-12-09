import { Component, computed, inject, input, Signal, signal, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, NgControl } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { SelectOptions } from '../select/select-options';

export type ChipsValue = string[] | string | null;

let nextId = 0;

/**
 * Wrapping pills: several choices (`multiple`, native checkboxes, the control holds `string[]`) or one
 * (native radios, the control holds `string`). In multiple mode the value is emitted in option order and
 * is `[]` when everything is cleared — the same as `mat-select`, so a consumer joining it sees no change.
 */
@Component({
  selector: 'app-chips',
  imports: [TranslatePipe],
  templateUrl: './chips.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './chips.component.scss',
})
export class ChipsComponent implements ControlValueAccessor {
  /** `{ label, value }` options or a flat list of strings, as in `app-select`. */
  public readonly options = input.required<SelectOptions<string>[] | string[]>();
  public readonly multiple = input<boolean>(false);
  public readonly label = input<string>('');
  /** The accessible name when there is no visible `label`. */
  public readonly ariaLabel = input<string>('');
  public readonly required = input<boolean>(false);

  protected readonly name: string = `app-chips-${nextId++}`;
  protected readonly labelId: string = `${this.name}-label`;

  protected readonly items: Signal<SelectOptions<string>[]> = computed(() =>
    this.options().map((item: SelectOptions<string> | string) =>
      typeof item === 'string' ? { label: item, value: item } : item
    )
  );

  /** Always a list inside the component; single mode holds at most one entry. */
  protected readonly selected = signal<string[]>([]);
  protected readonly disabled = signal<boolean>(false);

  private readonly ngControl = inject(NgControl, { self: true, optional: true });

  private onChange: (value: ChipsValue) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    if (this.ngControl) {
      this.ngControl.valueAccessor = this;
    }
  }

  public writeValue(value: ChipsValue): void {
    if (Array.isArray(value)) {
      this.selected.set([...value]);
    } else {
      this.selected.set(value === null || value === undefined ? [] : [value]);
    }
  }

  public registerOnChange(fn: (value: ChipsValue) => void): void {
    this.onChange = fn;
  }

  public registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  public setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected isSelected(value: string): boolean {
    return this.selected().includes(value);
  }

  protected toggle(value: string, checked: boolean): void {
    const picked = new Set<string>(this.selected());

    if (checked) {
      picked.add(value);
    } else {
      picked.delete(value);
    }

    const inOptionOrder: string[] = this.items()
      .map((item: SelectOptions<string>) => item.value)
      .filter((optionValue: string) => picked.has(optionValue));

    this.selected.set(inOptionOrder);
    this.onChange(inOptionOrder);
  }

  protected choose(value: string): void {
    this.selected.set([value]);
    this.onChange(value);
  }

  /** Moving between the chips of one group is not leaving the field. */
  protected onFocusOut(event: FocusEvent): void {
    const group = event.currentTarget as HTMLElement;

    if (!group.contains(event.relatedTarget as Node | null)) {
      this.onTouched();
    }
  }
}
