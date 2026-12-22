import { ChangeDetectorRef, Component, computed, inject, input, OnDestroy, OnInit, ChangeDetectionStrategy, Signal } from '@angular/core';
import { MatError, MatFormField, MatLabel, SubscriptSizing } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { ControlValueAccessor, FormControl, NgControl, ReactiveFormsModule } from '@angular/forms';
import { ErrorStateMatcher } from '@angular/material/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Subject, Subscription, takeUntil } from 'rxjs';
import { LayoutService } from '../../../services/layout.service';

class ParentErrorStateMatcher implements ErrorStateMatcher {
  constructor(private readonly ngControlRef: () => NgControl | null) {}

  isErrorState(): boolean {
    const parent = this.ngControlRef()?.control;
    return !!(parent && parent.invalid && (parent.touched || parent.dirty));
  }
}

/** `compact`: the outlined field at 40 px with no line reserved for an error, as `app-select`'s. */
export type InputTextAppearance = 'outline' | 'compact';

@Component({
  selector: 'app-input-text',
  imports: [MatFormField, MatLabel, MatInput, ReactiveFormsModule, TranslatePipe, MatError],
  templateUrl: './input-text.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './input-text.component.scss',
  host: { '[class.input-text--compact]': "appearance() === 'compact'" },
})
export class InputTextComponent implements ControlValueAccessor, OnInit, OnDestroy {
  type = input<string>('text');
  placeholder = input<string>('typeValue');
  label = input<string>('set label');
  required = input<boolean>(false);
  errorMessage = input<string>('error.fieldIsRequired');
  appearance = input<InputTextAppearance>('outline');
  /** Leaves the floating label out, for a row that shows it as text; `label` is then the accessible name. */
  hideLabel = input<boolean>(false);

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

  protected onBlur(): void {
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
