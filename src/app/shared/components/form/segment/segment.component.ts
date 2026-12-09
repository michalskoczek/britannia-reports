import { Component, computed, inject, input, Signal, signal, ChangeDetectionStrategy } from '@angular/core';
import { ControlValueAccessor, NgControl } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { SelectOptions } from '../select/select-options';

export type SegmentSize = 'form' | 'compact' | 'touch';

let nextId = 0;

/** One choice out of two to four short options. Longer lists belong in `app-select`. */
@Component({
  selector: 'app-segment',
  imports: [TranslatePipe],
  templateUrl: './segment.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './segment.component.scss',
})
export class SegmentComponent implements ControlValueAccessor {
  public readonly options = input.required<SelectOptions<string>[]>();
  public readonly label = input<string>('');
  /** The accessible name when there is no visible `label`. */
  public readonly ariaLabel = input<string>('');
  public readonly required = input<boolean>(false);
  public readonly size = input<SegmentSize>('form');

  protected readonly name: string = `app-segment-${nextId++}`;
  protected readonly labelId: string = `${this.name}-label`;

  protected readonly value = signal<string | null>(null);
  protected readonly disabled = signal<boolean>(false);

  /** Shown from the start, not after a touch: an empty required segment has no placeholder to say so. */
  protected readonly isMissing: Signal<boolean> = computed(
    () =>
      this.required() &&
      !this.disabled() &&
      !this.options().some((option: SelectOptions<string>) => option.value === this.value())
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

  protected select(value: string): void {
    this.value.set(value);
    this.onChange(value);
  }

  /** Moving between the options of one segment is not leaving the field. */
  protected onFocusOut(event: FocusEvent): void {
    const track = event.currentTarget as HTMLElement;

    if (!track.contains(event.relatedTarget as Node | null)) {
      this.onTouched();
    }
  }
}
