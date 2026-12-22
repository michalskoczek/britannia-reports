import { ChangeDetectionStrategy, ChangeDetectorRef, Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';

import { DateComponent } from './date.component';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { LayoutService } from '../../../services/layout.service';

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

describe('DateComponent — calendar-only field', () => {
  let fixture: ComponentFixture<ParentWriteDateComponentHostComponent>;

  const field = () => fixture.componentInstance.form.controls.field;
  const query = <T extends HTMLElement>(selector: string): T => fixture.nativeElement.querySelector(selector);
  const input = (): HTMLInputElement => query('input');
  const clearButton = (): HTMLButtonElement | null => query('button.clear');
  const isCalendarOpen = (): boolean => !!document.querySelector('mat-calendar');

  const click = (selector: string): void => {
    query(selector).click();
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
    fixture.detectChanges();
  });

  it('opens the calendar on a click on the text', () => {
    click('input');

    expect(isCalendarOpen()).toBeTrue();
  });

  it('opens the calendar on a click on the box around the text', () => {
    click('.mat-mdc-text-field-wrapper');

    expect(isCalendarOpen()).toBeTrue();
  });

  it('opens the calendar from the icon', () => {
    click('mat-datepicker-toggle button');

    expect(isCalendarOpen()).toBeTrue();
  });

  it('does not open the calendar on a click under the box', () => {
    field().markAsTouched();
    fixture.detectChanges();
    click('mat-error');

    expect(isCalendarOpen()).toBeFalse();
  });

  it('does not open the calendar when disabled', () => {
    field().disable();
    fixture.detectChanges();
    click('.mat-mdc-text-field-wrapper');

    expect(isCalendarOpen()).toBeFalse();
  });

  for (const init of [{ key: 'Enter' }, { key: 'ArrowDown', altKey: true }]) {
    it(`opens the calendar on ${init.altKey ? 'Alt+' : ''}${init.key} and stops the browser's own action`, () => {
      const event = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true });
      input().dispatchEvent(event);
      fixture.detectChanges();

      expect(isCalendarOpen()).toBeTrue();
      // The browser submits the form on Enter only when nobody prevented it.
      expect(event.defaultPrevented).toBeTrue();
    });
  }

  it('does not accept typing', () => {
    expect(input().readOnly).toBeTrue();
  });

  it('shows the clear button only for a set and enabled field', () => {
    expect(clearButton()).toBeNull();

    field().setValue(new Date(2026, 5, 12));
    fixture.detectChanges();
    expect(clearButton()).not.toBeNull();

    field().disable();
    fixture.detectChanges();
    expect(clearButton()).toBeNull();
  });

  it('empties the parent control and keeps the calendar closed', () => {
    field().setValue(new Date(2026, 5, 12));
    fixture.detectChanges();
    click('button.clear');

    expect(field().value).toBeNull();
    expect(field().dirty).toBeTrue();
    expect(field().touched).toBeTrue();
    expect(input().value).toBe('');
    expect(clearButton()).toBeNull();
    expect(document.activeElement).toBe(input());
    expect(isCalendarOpen()).toBeFalse();
  });
});

describe('DateComponent — room for an error', () => {
  let fixture: ComponentFixture<DateComponent>;
  let isPhone: WritableSignal<boolean>;

  const reservesErrorLine = (): boolean =>
    fixture.nativeElement.querySelector('.mat-mdc-form-field-subscript-dynamic-size') === null;

  beforeEach(async () => {
    isPhone = signal(false);

    await TestBed.configureTestingModule({
      imports: [DateComponent],
      providers: [
        ...translateTestingProviders,
        provideNativeDateAdapter(),
        { provide: LayoutService, useValue: { isPhone } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DateComponent);
    fixture.detectChanges();
  });

  it('reserves a line for the error from 640 px and none on a phone', () => {
    expect(reservesErrorLine()).toBeTrue();

    isPhone.set(true);
    fixture.detectChanges();

    expect(reservesErrorLine()).toBeFalse();
  });
});
