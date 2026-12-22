import {
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  input,
  OnDestroy,
  OnInit,
  output,
  ChangeDetectionStrategy,
  Signal,
} from '@angular/core';
import { MatError, MatFormField, MatLabel, SubscriptSizing } from '@angular/material/form-field';
import { MatOption, MatOptionSelectionChange, ErrorStateMatcher } from '@angular/material/core';
import { MatSelect } from '@angular/material/select';
import { TranslatePipe } from '@ngx-translate/core';
import { ControlValueAccessor, FormControl, NgControl, ReactiveFormsModule } from '@angular/forms';
import { Subject, Subscription, takeUntil } from 'rxjs';
import { SelectOptions } from './select-options';
import { LayoutService } from '../../../services/layout.service';

/**
 * `outline` is the form field every report uses. `plain` is a bare dropdown without the field's
 * outline, label or error line — the value in bold with an arrow, as in a report's context strip,
 * where a small heading above says what the list is. Its accessible name is `label`. `compact` is the
 * outlined field at 40 px with no line reserved under it for an error (the line appears only with
 * one), for rows of fields such as the year-end grades and path.
 */
export type SelectAppearance = 'outline' | 'plain' | 'compact';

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
  host: {
    '[class.select--plain]': "appearance() === 'plain'",
    '[class.select--compact]': "appearance() === 'compact'",
  },
})
export class SelectComponent implements ControlValueAccessor, OnInit, OnDestroy {
  label = input<string>('set label');
  placeholder = input<string>('selectValue');
  required = input<boolean>(false);
  errorMessage = input<string>('error.fieldIsRequired');
  multiple = input<boolean>(false);
  appearance = input<SelectAppearance>('outline');
  /**
   * Leaves the floating label out, for a field whose row already shows the label as text; `label` is
   * then the accessible name. Ignored by `plain`, which never shows one.
   */
  hideLabel = input<boolean>(false);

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

  private readonly isPhone: Signal<boolean> = inject(LayoutService).isPhone;

  /** No line is reserved for an error on a phone; one that appears pushes the next field down. */
  protected readonly subscriptSizing: Signal<SubscriptSizing> = computed(() =>
    this.appearance() === 'compact' || this.isPhone() ? 'dynamic' : 'fixed',
  );

  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();
  private parentEvents: Subscription | null = null;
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
    // Called once the forms directive has its control, and again if it gets another one.
    this.watchParentControl();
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

  /**
   * The red error is the parent control's state, which this OnPush view does not read in its own
   * template. A write from outside — a picked student, an applied template — reaches the control
   * through `writeValue` and changes that state without any event here, so mark the view for check
   * on every event of the parent control.
   */
  private watchParentControl(): void {
    this.parentEvents?.unsubscribe();
    this.parentEvents =
      this.ngControl?.control?.events
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => this.changeDetector.markForCheck()) ?? null;
  }
}
