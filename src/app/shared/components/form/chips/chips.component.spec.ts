import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { SelectOptions } from '../select/select-options';
import { ChipsComponent } from './chips.component';

@Component({
  imports: [ChipsComponent, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-chips [formControl]="many" [options]="names" [multiple]="true" label="Teachers" />
    <app-chips [formControl]="one" [options]="types" ariaLabel="Exam type" [required]="true" />
  `,
})
class HostComponent {
  public readonly many = new FormControl<string[] | null>(null);
  public readonly one = new FormControl<string | null>(null);
  public readonly names: string[] = ['Anna', 'Beata', 'Celina'];
  public readonly types: SelectOptions<string>[] = [
    { label: 'Starters', value: 'starters' },
    { label: 'Movers', value: 'movers' },
  ];
}

describe('ChipsComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const chips = (index = 0): HTMLElement => fixture.nativeElement.querySelectorAll('app-chips')[index];
  const group = (index = 0): HTMLElement => chips(index).querySelector('.chips')!;
  const inputs = (index = 0): HTMLInputElement[] => Array.from(chips(index).querySelectorAll('input'));
  const checked = (index = 0): boolean[] => inputs(index).map((input: HTMLInputElement) => input.checked);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [...translateTestingProviders],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('multiple', () => {
    it('renders a null value as nothing chosen, with checkboxes', () => {
      expect(inputs().every((input: HTMLInputElement) => input.type === 'checkbox')).toBeTrue();
      expect(checked()).toEqual([false, false, false]);
    });

    it('emits the chosen values in option order, not click order, and makes the control dirty', () => {
      inputs()[2].click();
      inputs()[0].click();
      fixture.detectChanges();

      expect(host.many.value).toEqual(['Anna', 'Celina']);
      expect(host.many.dirty).toBeTrue();
      expect(checked()).toEqual([true, false, true]);
    });

    it('emits an empty list once every chip is cleared', () => {
      inputs()[1].click();
      inputs()[1].click();
      fixture.detectChanges();

      expect(host.many.value).toEqual([]);
    });

    it('shows a list set by the form, e.g. a template, without making it dirty', () => {
      host.many.setValue(['Beata', 'Celina']);
      fixture.detectChanges();

      expect(checked()).toEqual([false, true, true]);
      expect(host.many.dirty).toBeFalse();

      host.many.reset();
      fixture.detectChanges();

      expect(checked()).toEqual([false, false, false]);
    });

    it('is a named group of independent toggles, so Space toggles a chip', () => {
      const labelId: string = group().getAttribute('aria-labelledby')!;

      expect(group().getAttribute('role')).toBe('group');
      expect(document.getElementById(labelId)!.textContent).toContain('Teachers');
      expect(inputs().every((input: HTMLInputElement) => !input.name)).toBeTrue();
    });
  });

  describe('single', () => {
    it('writes the clicked value as a string, with radios in one named group', () => {
      inputs(1)[1].click();
      fixture.detectChanges();

      expect(host.one.value).toBe('movers');
      expect(checked(1)).toEqual([false, true]);
      expect(group(1).getAttribute('role')).toBe('radiogroup');
      expect(group(1).getAttribute('aria-label')).toBe('Exam type');
      expect(new Set(inputs(1).map((input: HTMLInputElement) => input.name)).size).toBe(1);
    });

    it('shows a value set by the form', () => {
      host.one.setValue('starters');
      fixture.detectChanges();

      expect(checked(1)).toEqual([true, false]);
      expect(host.one.dirty).toBeFalse();
    });
  });

  it('disables every chip with the control', () => {
    host.many.disable();
    fixture.detectChanges();

    expect(inputs().every((input: HTMLInputElement) => input.disabled)).toBeTrue();

    inputs()[0].click();

    expect(host.many.value).toBeNull();
  });

  it('is touched only when focus leaves the whole group', () => {
    inputs()[0].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: inputs()[1] }));
    expect(host.many.touched).toBeFalse();

    inputs()[1].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    expect(host.many.touched).toBeTrue();
  });
});
