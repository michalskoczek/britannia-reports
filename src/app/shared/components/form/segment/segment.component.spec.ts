import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { SelectOptions } from '../select/select-options';
import { SegmentComponent } from './segment.component';

@Component({
  imports: [SegmentComponent, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-segment [formControl]="control" [options]="options" [label]="label" ariaLabel="Language" [required]="true" />
    <app-segment [formControl]="other" [options]="options" ariaLabel="Other" size="compact" />
  `,
})
class HostComponent {
  public readonly control = new FormControl<string | null>(null);
  public readonly other = new FormControl<string | null>('a');
  public readonly options: SelectOptions<string>[] = [
    { label: 'First', value: 'a' },
    { label: 'Second', value: 'b' },
  ];
  public label = 'Sex';
}

describe('SegmentComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const segment = (index = 0): HTMLElement => fixture.nativeElement.querySelectorAll('app-segment')[index];
  const group = (index = 0): HTMLElement => segment(index).querySelector('[role="radiogroup"]')!;
  const radios = (index = 0): HTMLInputElement[] => Array.from(segment(index).querySelectorAll('input'));
  const checked = (index = 0): boolean[] => radios(index).map((radio: HTMLInputElement) => radio.checked);
  const hasErrorFrame = (index = 0): boolean => group(index).classList.contains('track--error');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [...translateTestingProviders],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('writes the clicked option to the form and makes it dirty', () => {
    radios()[1].click();
    fixture.detectChanges();

    expect(host.control.value).toBe('b');
    expect(host.control.dirty).toBeTrue();
    expect(checked()).toEqual([false, true]);
  });

  it('shows a value set by the form without making it dirty', () => {
    host.control.setValue('a');
    fixture.detectChanges();

    expect(checked()).toEqual([true, false]);
    expect(host.control.dirty).toBeFalse();

    host.control.reset();
    fixture.detectChanges();

    expect(checked()).toEqual([false, false]);
  });

  it('keeps the selection when the selected option is clicked again', () => {
    radios()[0].click();
    radios()[0].click();
    fixture.detectChanges();

    expect(host.control.value).toBe('a');
    expect(checked()).toEqual([true, false]);
  });

  it('keeps two segments on one page independent', () => {
    radios()[1].click();
    fixture.detectChanges();

    expect(checked(1)).toEqual([true, false]);
    expect(host.other.value).toBe('a');
  });

  it('disables every option with the control', () => {
    host.control.disable();
    fixture.detectChanges();

    expect(radios().every((radio: HTMLInputElement) => radio.disabled)).toBeTrue();
    expect(hasErrorFrame()).toBeFalse();

    radios()[1].click();

    expect(host.control.value).toBeNull();
  });

  it('frames an empty required segment until an option is chosen', () => {
    expect(hasErrorFrame()).toBeTrue();
    expect(group().getAttribute('aria-invalid')).toBe('true');

    radios()[0].click();
    fixture.detectChanges();

    expect(hasErrorFrame()).toBeFalse();
    expect(group().hasAttribute('aria-invalid')).toBeFalse();
  });

  it('does not frame an empty optional segment', () => {
    host.other.reset();
    fixture.detectChanges();

    expect(hasErrorFrame(1)).toBeFalse();
  });

  it('is named by its visible label, or by ariaLabel without one', () => {
    const labelId: string = group().getAttribute('aria-labelledby')!;

    expect(document.getElementById(labelId)!.textContent).toContain('Sex');
    expect(group().hasAttribute('aria-label')).toBeFalse();
    expect(group(1).getAttribute('aria-label')).toBe('Other');
  });

  it('is touched only when focus leaves the whole segment', () => {
    radios()[0].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: radios()[1] }));
    expect(host.control.touched).toBeFalse();

    radios()[1].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    expect(host.control.touched).toBeTrue();
  });
});
