import { ChangeDetectionStrategy, ChangeDetectorRef, Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';

import { TextareaComponent } from './textarea.component';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { LayoutService } from '../../../services/layout.service';

@Component({
  imports: [ReactiveFormsModule, TextareaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <app-textarea formControlName="field"></app-textarea>
    </form>
  `,
})
class ParentWriteTextareaComponentHostComponent {
  form = new FormGroup({ field: new FormControl<unknown>(null, Validators.required) });
}

/**
 * The red error comes from the parent control, and Material recomputes it only when this OnPush
 * control's view is checked. A value the parent writes (a picked student, an applied template)
 * reaches the control through `writeValue`, outside any event of its own, so the control must
 * still refresh. The host leaves out `[required]` on purpose: with it the inner control's own
 * validator changes status and hides the gap; the semester form's `name` field has none.
 */
describe('TextareaComponent — error state after a parent write', () => {
  let fixture: ComponentFixture<ParentWriteTextareaComponentHostComponent>;

  const isInvalid = (): boolean =>
    fixture.nativeElement.querySelector('mat-form-field').classList.contains('mat-form-field-invalid');

  /** The parent was checked for its own reason, as after a click elsewhere in the report. */
  const checkParent = (): void => {
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ParentWriteTextareaComponentHostComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentWriteTextareaComponentHostComponent);
    fixture.componentInstance.form.controls.field.markAsTouched();
    fixture.detectChanges();
  });

  it('clears the error when the parent fills a touched empty field', () => {
    expect(isInvalid()).toBeTrue();

    fixture.componentInstance.form.controls.field.setValue('Opis');
    checkParent();

    expect(isInvalid()).toBeFalse();
  });

  it('shows the error when the parent empties a touched field', () => {
    fixture.componentInstance.form.controls.field.setValue('Opis');
    checkParent();
    fixture.componentInstance.form.controls.field.setValue(null);
    checkParent();

    expect(isInvalid()).toBeTrue();
  });
});

describe('TextareaComponent — room for an error', () => {
  let fixture: ComponentFixture<TextareaComponent>;
  let isPhone: WritableSignal<boolean>;

  const reservesErrorLine = (): boolean =>
    fixture.nativeElement.querySelector('.mat-mdc-form-field-subscript-dynamic-size') === null;

  beforeEach(async () => {
    isPhone = signal(false);

    await TestBed.configureTestingModule({
      imports: [TextareaComponent],
      providers: [
        ...translateTestingProviders,
        { provide: LayoutService, useValue: { isPhone } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TextareaComponent);
    fixture.detectChanges();
  });

  it('reserves a line for the error from 640 px and none on a phone', () => {
    expect(reservesErrorLine()).toBeTrue();

    isPhone.set(true);
    fixture.detectChanges();

    expect(reservesErrorLine()).toBeFalse();
  });
});
