import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';

import { DateComponent } from './date.component';
import { translateTestingProviders } from '../../../testing/translate-testing';

describe('DateComponent', () => {
  let component: DateComponent;
  let fixture: ComponentFixture<DateComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DateComponent],
      providers: [...translateTestingProviders, { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }, provideNativeDateAdapter()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DateComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

@Component({
  imports: [ReactiveFormsModule, DateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <app-date formControlName="field"></app-date>
    </form>
  `,
})
class ParentWriteDateComponentHostComponent {
  form = new FormGroup({ field: new FormControl<unknown>(null, Validators.required) });
}

/**
 * The red error comes from the parent control, and Material recomputes it only when this OnPush
 * control's view is checked. A value the parent writes (a picked student, an applied template)
 * reaches the control through `writeValue`, outside any event of its own, so the control must
 * still refresh. The host leaves out `[required]` on purpose: with it the inner control's own
 * validator changes status and hides the gap; the semester form's `name` field has none.
 */
describe('DateComponent — error state after a parent write', () => {
  let fixture: ComponentFixture<ParentWriteDateComponentHostComponent>;

  const isInvalid = (): boolean =>
    fixture.nativeElement.querySelector('mat-form-field').classList.contains('mat-form-field-invalid');

  /** The parent was checked for its own reason, as after a click elsewhere in the report. */
  const checkParent = (): void => {
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ParentWriteDateComponentHostComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideNativeDateAdapter(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentWriteDateComponentHostComponent);
    fixture.componentInstance.form.controls.field.markAsTouched();
    fixture.detectChanges();
  });

  it('clears the error when the parent fills a touched empty field', () => {
    expect(isInvalid()).toBeTrue();

    fixture.componentInstance.form.controls.field.setValue(new Date(2026, 5, 12));
    checkParent();

    expect(isInvalid()).toBeFalse();
  });

  it('shows the error when the parent empties a touched field', () => {
    fixture.componentInstance.form.controls.field.setValue(new Date(2026, 5, 12));
    checkParent();
    fixture.componentInstance.form.controls.field.setValue(null);
    checkParent();

    expect(isInvalid()).toBeTrue();
  });
});
