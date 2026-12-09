import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslateService } from '@ngx-translate/core';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { RatingOption } from './rating-option';
import { RatingComponent, stripScorePrefix, withStudentName } from './rating.component';

@Component({
  imports: [RatingComponent, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-rating [formControl]="control" [options]="options()" label="Pronunciation" [required]="true" />
    <app-rating [formControl]="other" [options]="options()" label="Homework" [studentName]="studentName()" />
  `,
})
class HostComponent {
  public readonly control = new FormControl<string | null>(null, Validators.required);
  public readonly other = new FormControl<string | null>('sentence four');
  public readonly studentName = signal<string | null>('');
  public readonly options = signal<RatingOption[]>([
    { score: '5', label: 'markFive', value: 'sentence five' },
    { score: '4', label: 'markFour', value: 'sentence four' },
    { score: '3', label: 'markThree', value: 'sentence three' },
    { score: '2', label: 'markTwo', value: 'sentence two' },
  ]);
}

describe('RatingComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const rating = (index = 0): HTMLElement => fixture.nativeElement.querySelectorAll('app-rating')[index];
  const group = (index = 0): HTMLElement => rating(index).querySelector('[role="radiogroup"]')!;
  const radios = (index = 0): HTMLInputElement[] => Array.from(rating(index).querySelectorAll('input'));
  const checked = (index = 0): boolean[] => radios(index).map((radio: HTMLInputElement) => radio.checked);
  const sentence = (index = 0): string => rating(index).querySelector('.sentence')!.textContent!.trim();
  const hasError = (index = 0): boolean =>
    rating(index).querySelector('.rating-row')!.classList.contains('rating-row--error');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [...translateTestingProviders],
    }).compileComponents();

    const translate: TranslateService = TestBed.inject(TranslateService);
    translate.setTranslation('en', {
      markFive: '5 – Very good sentence.',
      markFour: '4 - X writes good sentences.',
      markThree: '3 – Fair sentence.',
      markTwo: '2 – Weak sentence.',
      formControls: { rating: { emptyHint: 'Choose a grade' } },
    });
    translate.use('en');

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('shows one button per option with its score', () => {
    const scores: string[] = Array.from(rating().querySelectorAll('.score')).map((label: Element) =>
      label.textContent!.trim()
    );

    expect(scores).toEqual(['5', '4', '3', '2']);
  });

  it('writes the value of the clicked score, not its label, and makes the control dirty', () => {
    radios()[2].click();
    fixture.detectChanges();

    expect(host.control.value).toBe('sentence three');
    expect(host.control.dirty).toBeTrue();
    expect(checked()).toEqual([false, false, true, false]);
  });

  it('shows a value set by the form without making it dirty', () => {
    host.control.setValue('sentence two');
    fixture.detectChanges();

    expect(checked()).toEqual([false, false, false, true]);
    expect(host.control.dirty).toBeFalse();

    host.control.reset();
    fixture.detectChanges();

    expect(checked()).toEqual([false, false, false, false]);
  });

  it('keeps the score when the chosen one is clicked again', () => {
    radios()[0].click();
    radios()[0].click();
    fixture.detectChanges();

    expect(host.control.value).toBe('sentence five');
  });

  it('shows the chosen sentence without its score prefix, and a hint when empty', () => {
    expect(sentence()).toBe('Choose a grade');

    radios()[0].click();
    fixture.detectChanges();
    expect(sentence()).toBe('Very good sentence.');

    expect(sentence(1)).toBe('X writes good sentences.');
  });

  it('follows a changed option list, as when the sex flips', () => {
    host.control.setValue('sentence five');
    fixture.detectChanges();

    host.options.set([{ score: '5', label: 'markFive', value: 'other variant' }, ...host.options().slice(1)]);
    host.control.setValue('other variant');
    fixture.detectChanges();

    expect(checked()[0]).toBeTrue();
    expect(host.control.value).toBe('other variant');
  });

  it('frames an empty required rating only after it is touched', () => {
    expect(hasError()).toBeFalse();
    expect(group().hasAttribute('aria-invalid')).toBeFalse();

    host.control.markAsTouched();
    fixture.detectChanges();

    expect(hasError()).toBeTrue();
    expect(group().getAttribute('aria-invalid')).toBe('true');
    expect(rating().querySelector('.error')).not.toBeNull();

    radios()[1].click();
    fixture.detectChanges();

    expect(hasError()).toBeFalse();
  });

  it('disables every score with the control', () => {
    host.control.disable();
    fixture.detectChanges();

    expect(radios().every((radio: HTMLInputElement) => radio.disabled)).toBeTrue();

    radios()[1].click();

    expect(host.control.value).toBeNull();
  });

  it('is named by its label and described by its sentence', () => {
    const labelId: string = group().getAttribute('aria-labelledby')!;
    const sentenceId: string = group().getAttribute('aria-describedby')!;

    expect(document.getElementById(labelId)!.textContent).toContain('Pronunciation');
    expect(document.getElementById(sentenceId)!.textContent).toContain('Choose a grade');
  });

  it('keeps two ratings on one page independent', () => {
    radios()[3].click();
    fixture.detectChanges();

    expect(checked(1)).toEqual([false, true, false, false]);
    expect(host.other.value).toBe('sentence four');
  });

  it('uses one native radio group per rating, so arrow keys move the choice', () => {
    expect(radios().every((radio: HTMLInputElement) => radio.type === 'radio')).toBeTrue();
    expect(new Set(radios().map((radio: HTMLInputElement) => radio.name)).size).toBe(1);
    expect(radios()[0].name).not.toBe(radios(1)[0].name);
  });

  it('is touched only when focus leaves the whole rating', () => {
    radios()[0].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: radios()[1] }));
    expect(host.control.touched).toBeFalse();

    radios()[1].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    expect(host.control.touched).toBeTrue();
  });

  it('reads the name for the text in place of the leading X, and only on screen', () => {
    expect(sentence(1)).toBe('X writes good sentences.');

    host.studentName.set('Jaś');
    fixture.detectChanges();

    expect(sentence(1)).toBe('Jaś writes good sentences.');
    expect(host.other.value).toBe('sentence four');

    host.studentName.set('   ');
    fixture.detectChanges();

    expect(sentence(1)).toBe('X writes good sentences.');
  });
});

describe('stripScorePrefix', () => {
  it('removes a leading score with an en dash or a hyphen', () => {
    expect(stripScorePrefix('5 – X is great.')).toBe('X is great.');
    expect(stripScorePrefix('2 - X is weak.')).toBe('X is weak.');
  });

  it('leaves text without a prefix untouched', () => {
    expect(stripScorePrefix('X scored 5 – a lot.')).toBe('X scored 5 – a lot.');
  });
});

describe('withStudentName', () => {
  it('replaces only a leading X followed by a space', () => {
    expect(withStudentName('X uses X-rays.', 'Ola')).toBe('Ola uses X-rays.');
    expect(withStudentName('Xavier reads.', 'Ola')).toBe('Xavier reads.');
    expect(withStudentName('X reads.', '')).toBe('X reads.');
  });
});
