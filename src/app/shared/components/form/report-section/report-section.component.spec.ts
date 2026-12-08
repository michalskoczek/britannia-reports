import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { ReportSectionComponent } from './report-section.component';

@Component({
  imports: [ReportSectionComponent, ReactiveFormsModule],
  template: `
    <app-report-section
      title="Ocena opisowa"
      summary="6 ocen · frekwencja 5"
      [form]="form"
      [requiredControls]="['mark', 'name']"
    >
      <form [formGroup]="form">
        <input class="mark" formControlName="mark" />
      </form>
    </app-report-section>
    <app-report-section
      title="Rekomendacje"
      [form]="form"
      [requiredControls]="['recommend', 'exam']"
      [optional]="true"
      [expanded]="false"
    >
      <p class="inside">Recommendations</p>
    </app-report-section>
  `,
})
class HostComponent {
  public readonly form = new FormGroup({
    mark: new FormControl<string | null>(null, Validators.required),
    name: new FormControl<string | null>(null, Validators.required),
    recommend: new FormControl<boolean>(false),
    exam: new FormControl<string | null>(null),
  });
}

describe('ReportSectionComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const section = (index = 0): HTMLElement => fixture.nativeElement.querySelectorAll('app-report-section')[index];
  const toggle = (index = 0): HTMLButtonElement => section(index).querySelector('button.toggle')!;
  const content = (index = 0): HTMLElement => section(index).querySelector('.content')!;
  const summary = (index = 0): HTMLElement | null => section(index).querySelector('.summary');
  const meta = (index = 0): string => section(index).querySelector('.meta')?.textContent?.trim() ?? '';
  const statusIcon = (index = 0): string => section(index).querySelector('.status')!.textContent!.trim();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [...translateTestingProviders],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('toggles with a real button that reports aria-expanded and names its content', () => {
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(toggle().getAttribute('aria-controls')).toBe(content().id);
    expect(content().hidden).toBeFalse();

    toggle().click();
    fixture.detectChanges();

    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(content().hidden).toBeTrue();

    toggle().click();
    fixture.detectChanges();

    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(content().hidden).toBeFalse();
  });

  it('starts collapsed when expanded is false', () => {
    expect(toggle(1).getAttribute('aria-expanded')).toBe('false');
    expect(content(1).hidden).toBeTrue();
  });

  it('shows the summary only while collapsed', () => {
    expect(summary()).toBeNull();

    toggle().click();
    fixture.detectChanges();

    expect(summary()!.textContent).toContain('6 ocen · frekwencja 5');
  });

  it('keeps the content and its controls in the DOM while collapsed', () => {
    toggle().click();
    fixture.detectChanges();

    const input: HTMLInputElement = content().querySelector('input.mark')!;

    expect(input).not.toBeNull();

    input.value = 'bardzo dobry';
    input.dispatchEvent(new Event('input'));

    expect(host.form.controls.mark.value).toBe('bardzo dobry');
    expect(content(1).querySelector('.inside')).not.toBeNull();
  });

  it('counts the invalid controls among the given ones and follows their validity', () => {
    expect(statusIcon()).toBe('error');
    expect(meta()).toBe('reportSection.missing');

    const component: ReportSectionComponent = fixture.debugElement.children[0].componentInstance;
    const missing = (): number => (component as unknown as { missing: () => number }).missing();

    expect(missing()).toBe(2);

    host.form.controls.mark.setValue('dobry');
    fixture.detectChanges();

    expect(missing()).toBe(1);

    host.form.controls.name.setValue('Jan Kowalski');
    fixture.detectChanges();

    expect(missing()).toBe(0);
    expect(statusIcon()).toBe('check_circle');
    expect(meta()).toBe('');

    host.form.controls.name.setValue('');
    fixture.detectChanges();

    expect(missing()).toBe(1);
    expect(statusIcon()).toBe('error');
  });

  it('shows "optional" for an optional section until one of its controls holds a value', () => {
    expect(statusIcon(1)).toBe('radio_button_unchecked');
    expect(meta(1)).toBe('reportSection.optional');

    host.form.controls.recommend.setValue(true);
    fixture.detectChanges();

    expect(statusIcon(1)).toBe('check_circle');
    expect(meta(1)).toBe('');

    host.form.controls.recommend.setValue(false);
    fixture.detectChanges();

    expect(statusIcon(1)).toBe('radio_button_unchecked');
  });
});
