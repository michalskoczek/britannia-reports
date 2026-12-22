import { ChangeDetectorRef, Component, ChangeDetectionStrategy, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';

import { InputTextComponent } from './input-text.component';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { LayoutService } from '../../../services/layout.service';

describe('InputTextComponent', () => {
  let component: InputTextComponent;
  let fixture: ComponentFixture<InputTextComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InputTextComponent],
      providers: [...translateTestingProviders],
    }).compileComponents();

    fixture = TestBed.createComponent(InputTextComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('names the input by its label instead of showing it when the label is hidden', () => {
    fixture.componentRef.setInput('label', 'frequency');
    fixture.componentRef.setInput('appearance', 'compact');
    fixture.componentRef.setInput('hideLabel', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-label')).toBeNull();
    expect(fixture.nativeElement.classList).toContain('input-text--compact');
    expect(fixture.nativeElement.querySelector('input').getAttribute('aria-label')).toBe('frequency');
  });
});

@Component({
  imports: [ReactiveFormsModule, InputTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <app-input-text formControlName="score" [type]="'number'"></app-input-text>
      <app-input-text formControlName="note" [type]="'text'"></app-input-text>
    </form>
  `,
})
class ValueTypeHostComponent {
  form = new FormGroup({
    score: new FormControl<unknown>(null),
    note: new FormControl<unknown>(null),
  });
}

/**
 * The template deliberately spells the number input out twice rather than binding `[type]`, because
 * Angular's `NumberValueAccessor` selector (`input[type=number][formControl]`) matches a static
 * attribute only. Collapsing the two branches back into one would silently downgrade every numeric
 * control to `DefaultValueAccessor` and start writing strings — which reaches the Cambridge PDF
 * through `GenerateTable.formatScore`, where `0` and `"0"` do not render the same. This spec is what
 * catches that.
 */
describe('InputTextComponent — value type by input type', () => {
  let fixture: ComponentFixture<ValueTypeHostComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ValueTypeHostComponent],
      providers: [...translateTestingProviders],
    }).compileComponents();

    fixture = TestBed.createComponent(ValueTypeHostComponent);
    fixture.detectChanges();
  });

  it('writes a number for type="number" and a string for type="text"', () => {
    const [numberInput, textInput]: HTMLInputElement[] = Array.from(fixture.nativeElement.querySelectorAll('input'));

    numberInput.value = '85';
    numberInput.dispatchEvent(new Event('input'));
    textInput.value = '85';
    textInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.componentInstance.form.controls.score.value).toBe(85);
    expect(fixture.componentInstance.form.controls.note.value).toBe('85');
  });
});

@Component({
  imports: [ReactiveFormsModule, InputTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <app-input-text formControlName="field"></app-input-text>
    </form>
  `,
})
class ParentWriteInputTextComponentHostComponent {
  form = new FormGroup({ field: new FormControl<unknown>(null, Validators.required) });
}

/**
 * The red error comes from the parent control, and Material recomputes it only when this OnPush
 * control's view is checked. A value the parent writes (a picked student, an applied template)
 * reaches the control through `writeValue`, outside any event of its own, so the control must
 * still refresh. The host leaves out `[required]` on purpose: with it the inner control's own
 * validator changes status and hides the gap; the semester form's `name` field has none.
 */
describe('InputTextComponent — error state after a parent write', () => {
  let fixture: ComponentFixture<ParentWriteInputTextComponentHostComponent>;

  const isInvalid = (): boolean =>
    fixture.nativeElement.querySelector('mat-form-field').classList.contains('mat-form-field-invalid');

  /** The parent was checked for its own reason, as after a click elsewhere in the report. */
  const checkParent = (): void => {
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ParentWriteInputTextComponentHostComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentWriteInputTextComponentHostComponent);
    fixture.componentInstance.form.controls.field.markAsTouched();
    fixture.detectChanges();
  });

  it('clears the error when the parent fills a touched empty field', () => {
    expect(isInvalid()).toBeTrue();

    fixture.componentInstance.form.controls.field.setValue('Ala');
    checkParent();

    expect(isInvalid()).toBeFalse();
  });

  it('shows the error when the parent empties a touched field', () => {
    fixture.componentInstance.form.controls.field.setValue('Ala');
    checkParent();
    fixture.componentInstance.form.controls.field.setValue(null);
    checkParent();

    expect(isInvalid()).toBeTrue();
  });
});

describe('InputTextComponent — room for an error', () => {
  let fixture: ComponentFixture<InputTextComponent>;
  let isPhone: WritableSignal<boolean>;

  const reservesErrorLine = (): boolean =>
    fixture.nativeElement.querySelector('.mat-mdc-form-field-subscript-dynamic-size') === null;

  beforeEach(async () => {
    isPhone = signal(false);

    await TestBed.configureTestingModule({
      imports: [InputTextComponent],
      providers: [
        ...translateTestingProviders,
        { provide: LayoutService, useValue: { isPhone } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(InputTextComponent);
    fixture.detectChanges();
  });

  it('reserves a line for the error from 640 px and none on a phone', () => {
    expect(reservesErrorLine()).toBeTrue();

    isPhone.set(true);
    fixture.detectChanges();

    expect(reservesErrorLine()).toBeFalse();
  });

  it('reserves none when compact, whatever the width', () => {
    fixture.componentRef.setInput('appearance', 'compact');
    fixture.detectChanges();

    expect(reservesErrorLine()).toBeFalse();
  });
});
