import { ChangeDetectorRef, Component, computed, inject, input, OnDestroy, OnInit, ChangeDetectionStrategy, Signal, signal } from '@angular/core';
import { MatError, MatFormField, MatFormFieldModule, MatLabel, SubscriptSizing } from '@angular/material/form-field';
import {
  MatDatepicker,
  MatDatepickerInput,
  MatDatepickerModule,
  MatDatepickerToggle,
} from '@angular/material/datepicker';
import { TranslatePipe } from '@ngx-translate/core';
import { MatIcon } from '@angular/material/icon';
import { MatInput, MatInputModule } from '@angular/material/input';
import { ControlValueAccessor, FormControl, NgControl, ReactiveFormsModule } from '@angular/forms';
import { ErrorStateMatcher } from '@angular/material/core';
import { Subject, Subscription, takeUntil } from 'rxjs';
import { LayoutService } from '../../../services/layout.service';

class ParentErrorStateMatcher implements ErrorStateMatcher {
  constructor(private readonly ngControlRef: () => NgControl | null) {}

  isErrorState(): boolean {
    const parent = this.ngControlRef()?.control;
    return !!(parent && parent.invalid && (parent.touched || parent.dirty));
  }
}

@Component({
  selector: 'app-date',
  imports: [
    MatLabel,
    MatDatepicker,
    MatFormField,
    MatError,
    MatDatepickerToggle,
    TranslatePipe,
    MatDatepickerInput,
    MatIcon,
    MatInput,
    ReactiveFormsModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
  ],
  templateUrl: './date.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './date.component.scss',
})
export class DateComponent implements ControlValueAccessor, OnInit, OnDestroy {
  label = input<string>('chooseDate');
  placeholder = input<string>('chooseDate');
  required = input<boolean>(false);
  errorMessage = input<string>('error.fieldIsRequired');

  public readonly ngControl = inject(NgControl, { self: true, optional: true });

  protected readonly control = new FormControl<Date | null>(null);
  protected readonly errorStateMatcher: ErrorStateMatcher;

  /** Signals, so that a write from the parent refreshes this OnPush view too. */
  protected readonly hasValue = signal(false);
  protected readonly disabled = signal(false);

  private readonly isPhone: Signal<boolean> = inject(LayoutService).isPhone;

  /** No line is reserved for an error on a phone; one that appears pushes the next field down. */
  protected readonly subscriptSizing: Signal<SubscriptSizing> = computed(() =>
    this.isPhone() ? 'dynamic' : 'fixed',
  );

  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();
  private parentEvents: Subscription | null = null;
  private onChange: (value: Date | null) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    if (this.ngControl) {
      this.ngControl.valueAccessor = this;
    }
    this.errorStateMatcher = new ParentErrorStateMatcher(() => this.ngControl);
  }

  ngOnInit(): void {
    this.control.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((value) => {
      this.hasValue.set(!!value);
      this.onChange(value);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  writeValue(value: Date | null): void {
    this.control.setValue(value, { emitEvent: false });
    this.hasValue.set(!!value);
  }

  registerOnChange(fn: (value: Date | null) => void): void {
    this.onChange = fn;
    // Called once the forms directive has its control, and again if it gets another one.
    this.watchParentControl();
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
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
   * The whole box opens the calendar, not only the input, which is lower than the box. The line under
   * the box (the error text) belongs to the same form field and must not. A disabled picker ignores
   * `open()`.
   */
  protected onBoxClick(event: MouseEvent, picker: MatDatepicker<Date>): void {
    const target = event.target as Element;

    if (!target.closest('.mat-mdc-form-field-subscript-wrapper')) {
      picker.open();
    }
  }

  /**
   * Enter would submit the surrounding form (a PDF download, or the group settings written to every
   * student), and Material handles Alt+Down only in a field that accepts typing.
   */
  protected onOpenKey(event: Event, picker: MatDatepicker<Date>): void {
    event.preventDefault();
    picker.open();
  }

  /** The button disappears with the value, so the focus goes to the field. */
  protected onClear(event: MouseEvent, dateInput: HTMLInputElement): void {
    event.stopPropagation();
    this.control.setValue(null);
    this.onTouched();
    dateInput.focus();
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
