import { ChangeDetectionStrategy, ChangeDetectorRef, Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';

import { SelectComponent } from './select.component';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { LayoutService } from '../../../services/layout.service';

describe('SelectComponent', () => {
  let component: SelectComponent;
  let fixture: ComponentFixture<SelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectComponent],
      providers: [...translateTestingProviders]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SelectComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('itemList', []);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('SelectComponent appearance', () => {
  let fixture: ComponentFixture<SelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectComponent],
      providers: [...translateTestingProviders],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectComponent);
    fixture.componentRef.setInput('itemList', ['a', 'b']);
    fixture.componentRef.setInput('label', 'students.picker.selectLabel');
  });

  it('renders the outlined form field by default', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-form-field')).not.toBeNull();
  });

  it('renders a bare dropdown named by its label when plain', () => {
    fixture.componentRef.setInput('appearance', 'plain');
    fixture.detectChanges();

    const select: HTMLElement = fixture.nativeElement.querySelector('mat-select');

    expect(fixture.nativeElement.querySelector('mat-form-field')).toBeNull();
    expect(select.getAttribute('aria-label')).toBe('students.picker.selectLabel');
  });

  it('keeps the floating label when compact, with no line reserved under the field', () => {
    fixture.componentRef.setInput('appearance', 'compact');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-label')).not.toBeNull();
    expect(fixture.nativeElement.classList).toContain('select--compact');
    expect(fixture.nativeElement.querySelector('.mat-mdc-form-field-subscript-dynamic-size')).not.toBeNull();
  });

  it('names the field by its label instead of showing it when the label is hidden', () => {
    fixture.componentRef.setInput('appearance', 'compact');
    fixture.componentRef.setInput('hideLabel', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('mat-label')).toBeNull();
    expect(fixture.nativeElement.querySelector('mat-select').getAttribute('aria-label')).toBe(
      'students.picker.selectLabel'
    );
  });
});

describe('SelectComponent picks', () => {
  let fixture: ComponentFixture<SelectComponent>;
  let picked: string[];
  let changed: string[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectComponent],
      providers: [...translateTestingProviders, { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } }],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectComponent);
    fixture.componentRef.setInput('itemList', ['a', 'b']);
    fixture.componentRef.setInput('appearance', 'plain');
    picked = [];
    changed = [];
    fixture.componentInstance.optionPicked.subscribe((value: string) => picked.push(value));
    fixture.componentInstance.selectionChange.subscribe((value: string) => changed.push(value));
    fixture.detectChanges();
  });

  /** Opens the panel and clicks the option labelled `label`, as the teacher does. */
  const pick = async (label: string): Promise<void> => {
    (fixture.nativeElement.querySelector('.mat-mdc-select-trigger') as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    const option: HTMLElement | undefined = Array.from(
      document.querySelectorAll<HTMLElement>('mat-option'),
    ).find((element: HTMLElement) => element.textContent?.trim() === label);

    option!.click();
    fixture.detectChanges();
    await fixture.whenStable();
  };

  it('reports every pick, also of the option already selected, where selectionChange stays silent', async () => {
    await pick('a');
    await pick('a');
    await pick('b');

    expect(picked).toEqual(['a', 'a', 'b']);
    expect(changed).toEqual(['a', 'b']);
  });

  it('stays silent on a programmatic write', () => {
    fixture.componentInstance.writeValue('b');
    fixture.detectChanges();

    expect(picked).toEqual([]);
  });
});

@Component({
  imports: [ReactiveFormsModule, SelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <app-select formControlName="field" [itemList]="['a', 'b']"></app-select>
    </form>
  `,
})
class ParentWriteSelectComponentHostComponent {
  form = new FormGroup({ field: new FormControl<unknown>(null, Validators.required) });
}

/**
 * The red error comes from the parent control, and Material recomputes it only when this OnPush
 * control's view is checked. A value the parent writes (a picked student, an applied template)
 * reaches the control through `writeValue`, outside any event of its own, so the control must
 * still refresh. The host leaves out `[required]` on purpose: with it the inner control's own
 * validator changes status and hides the gap; the semester form's `name` field has none.
 */
describe('SelectComponent — error state after a parent write', () => {
  let fixture: ComponentFixture<ParentWriteSelectComponentHostComponent>;

  const isInvalid = (): boolean =>
    fixture.nativeElement.querySelector('mat-form-field').classList.contains('mat-form-field-invalid');

  /** The parent was checked for its own reason, as after a click elsewhere in the report. */
  const checkParent = (): void => {
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ParentWriteSelectComponentHostComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ParentWriteSelectComponentHostComponent);
    fixture.componentInstance.form.controls.field.markAsTouched();
    fixture.detectChanges();
  });

  it('clears the error when the parent fills a touched empty field', () => {
    expect(isInvalid()).toBeTrue();

    fixture.componentInstance.form.controls.field.setValue('a');
    checkParent();

    expect(isInvalid()).toBeFalse();
  });

  it('shows the error when the parent empties a touched field', () => {
    fixture.componentInstance.form.controls.field.setValue('a');
    checkParent();
    fixture.componentInstance.form.controls.field.setValue(null);
    checkParent();

    expect(isInvalid()).toBeTrue();
  });
});

describe('SelectComponent — room for an error', () => {
  let fixture: ComponentFixture<SelectComponent>;
  let isPhone: WritableSignal<boolean>;

  const reservesErrorLine = (): boolean =>
    fixture.nativeElement.querySelector('.mat-mdc-form-field-subscript-dynamic-size') === null;

  beforeEach(async () => {
    isPhone = signal(false);

    await TestBed.configureTestingModule({
      imports: [SelectComponent],
      providers: [
        ...translateTestingProviders,
        { provide: LayoutService, useValue: { isPhone } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectComponent);
    fixture.componentRef.setInput('itemList', []);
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
