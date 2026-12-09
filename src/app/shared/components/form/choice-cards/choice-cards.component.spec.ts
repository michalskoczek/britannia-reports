import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { ChoiceCardOption, ChoiceCardsComponent } from './choice-cards.component';

@Component({
  imports: [ChoiceCardsComponent, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-choice-cards
      [formControl]="control"
      [options]="options"
      label="Recommendation"
      [locked]="off()"
      (selectionChange)="chosen.push($event)"
    />
    <app-choice-cards [formControl]="other" [options]="options" ariaLabel="Other" />
  `,
})
class HostComponent {
  public readonly control = new FormControl<string | null>(null);
  public readonly other = new FormControl<string | null>('1');
  public readonly options: ChoiceCardOption[] = [
    { label: 'Take the exam', value: '1', hint: 'In June' },
    { label: 'Take it later', value: '2' },
    { label: 'Not yet', value: '3' },
  ];
  public readonly off = signal(false);
  public readonly chosen: string[] = [];
}

describe('ChoiceCardsComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const cards = (index = 0): HTMLElement => fixture.nativeElement.querySelectorAll('app-choice-cards')[index];
  const group = (index = 0): HTMLElement => cards(index).querySelector('[role="radiogroup"]')!;
  const radios = (index = 0): HTMLInputElement[] => Array.from(cards(index).querySelectorAll('input'));
  const checked = (index = 0): boolean[] => radios(index).map((radio: HTMLInputElement) => radio.checked);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [...translateTestingProviders],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('writes the clicked card, makes the control dirty and emits selectionChange', () => {
    radios()[2].click();
    fixture.detectChanges();

    expect(host.control.value).toBe('3');
    expect(host.control.dirty).toBeTrue();
    expect(checked()).toEqual([false, false, true]);
    expect(host.chosen).toEqual(['3']);
  });

  it('shows a value set by the form without emitting selectionChange or making it dirty', () => {
    host.control.setValue('2');
    fixture.detectChanges();

    expect(checked()).toEqual([false, true, false]);
    expect(host.chosen).toEqual([]);
    expect(host.control.dirty).toBeFalse();
  });

  it('disables every card through the locked input', () => {
    host.off.set(true);
    fixture.detectChanges();

    expect(radios().every((radio: HTMLInputElement) => radio.disabled)).toBeTrue();
    expect(group().getAttribute('aria-disabled')).toBe('true');

    radios()[0].click();

    expect(host.control.value).toBeNull();
    expect(host.chosen).toEqual([]);
  });

  it('disables every card with the control', () => {
    host.control.disable();
    fixture.detectChanges();

    expect(radios().every((radio: HTMLInputElement) => radio.disabled)).toBeTrue();
  });

  it('is named by its label, or by ariaLabel without one', () => {
    const labelId: string = group().getAttribute('aria-labelledby')!;

    expect(document.getElementById(labelId)!.textContent).toContain('Recommendation');
    expect(group(1).getAttribute('aria-label')).toBe('Other');
  });

  it('uses one native radio group per set of cards, so arrow keys move the choice', () => {
    expect(new Set(radios().map((radio: HTMLInputElement) => radio.name)).size).toBe(1);
    expect(radios()[0].name).not.toBe(radios(1)[0].name);
    expect(checked(1)).toEqual([true, false, false]);
  });

  it('is touched only when focus leaves the whole group', () => {
    radios()[0].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: radios()[1] }));
    expect(host.control.touched).toBeFalse();

    radios()[1].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    expect(host.control.touched).toBeTrue();
  });

  it('shows a hint under the label only for an option that has one', () => {
    const hints: string[] = Array.from(cards().querySelectorAll('.hint')).map((hint: Element) =>
      hint.textContent!.trim()
    );

    expect(hints).toEqual(['In June']);
    expect(radios()[0].closest('label')!.textContent).toContain('Take the exam');
  });
});
