import { Component, inject, input, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { ControlValueAccessor, FormControl, NgControl, ReactiveFormsModule } from '@angular/forms';
import { ErrorStateMatcher } from '@angular/material/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Subject, takeUntil } from 'rxjs';

class ParentErrorStateMatcher implements ErrorStateMatcher {
  constructor(private readonly ngControlRef: () => NgControl | null) {}

  isErrorState(): boolean {
    const parent = this.ngControlRef()?.control;
    return !!(parent && parent.invalid && (parent.touched || parent.dirty));
  }
}

@Component({
  selector: 'app-input-text',
  imports: [MatFormField, MatLabel, MatInput, ReactiveFormsModule, TranslatePipe, MatError],
  templateUrl: './input-text.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './input-text.component.scss',
})
export class InputTextComponent implements ControlValueAccessor, OnInit, OnDestroy {
  type = input<string>('text');
  placeholder = input<string>('typeValue');
  label = input<string>('set label');
  required = input<boolean>(false);
  errorMessage = input<string>('error.fieldIsRequired');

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

  protected onBlur(): void {
    this.onTouched();
  }
}
