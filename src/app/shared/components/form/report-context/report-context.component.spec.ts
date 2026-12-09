import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { ReportContextComponent } from './report-context.component';

@Component({
  imports: [ReportContextComponent, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-report-context
      [studentName]="studentName()"
      classLabel="Klasa 5 SP"
      [templateName]="templateName()"
      periodLabel="Semestr"
      [form]="form"
      [requiredControls]="['studentName', 'sex']"
    >
      <form [formGroup]="form">
        <input class="student" formControlName="studentName" />
      </form>
    </app-report-context>
  `,
})
class HostComponent {
  public readonly studentName = signal('Jan Kowalski');
  public readonly templateName = signal('Klasa 5 semestr');
  public readonly form = new FormGroup({
    studentName: new FormControl<string | null>('Jan Kowalski', Validators.required),
    sex: new FormControl<string | null>('male', Validators.required),
  });
}

describe('ReportContextComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const root = (): HTMLElement => fixture.nativeElement.querySelector('app-report-context');
  const card = (): HTMLElement => root().querySelector('.context-card')!;
  const collapseButton = (): HTMLButtonElement => root().querySelector('button.collapse-button')!;
  const line = (): HTMLButtonElement | null => root().querySelector('button.line');
  const text = (element: Element | null): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();

  const collapse = (): void => {
    collapseButton().click();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [...translateTestingProviders],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('starts expanded, with the strip and a collapse button that names it', () => {
    expect(card().hidden).toBeFalse();
    expect(line()).toBeNull();
    expect(collapseButton().getAttribute('aria-expanded')).toBe('true');
    expect(collapseButton().getAttribute('aria-controls')).toBe(card().id);
  });

  it('collapses to one line and opens again from it', () => {
    collapse();

    expect(card().hidden).toBeTrue();
    expect(line()!.getAttribute('aria-expanded')).toBe('false');
    expect(line()!.getAttribute('aria-controls')).toBe(card().id);

    line()!.click();
    fixture.detectChanges();

    expect(card().hidden).toBeFalse();
    expect(line()).toBeNull();
  });

  it('keeps keyboard focus on the card: on the line after collapsing, on the collapse button after opening', async () => {
    collapseButton().focus();
    collapse();
    await fixture.whenStable();

    expect(document.activeElement).toBe(line());

    line()!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.activeElement).toBe(collapseButton());
  });

  it('says who, which class, which template and which period on the collapsed line', () => {
    collapse();

    const said: string = text(line());

    expect(text(line()!.querySelector('.avatar'))).toBe('JK');
    expect(said).toContain('Jan Kowalski');
    expect(said).toContain('Klasa 5 SP');
    expect(said).toContain('Klasa 5 semestr');
    expect(said).toContain('· Semestr');
    expect(said).toContain('reportContext.change');
  });

  it('leaves the template out when none was applied, and names the gap when no student is chosen', () => {
    host.templateName.set('');
    host.studentName.set('');
    fixture.detectChanges();
    collapse();

    expect(line()!.querySelector('.template')).toBeNull();
    expect(text(line())).toContain('reportContext.noStudent');
  });

  it('shows the missing count instead of the summary while a required control is invalid', () => {
    host.form.controls.studentName.setValue(null);
    host.form.controls.sex.setValue(null);
    fixture.detectChanges();
    collapse();

    const missing = (): number =>
      (
        fixture.debugElement.children[0].componentInstance as unknown as {
          missing: () => number;
        }
      ).missing();

    expect(missing()).toBe(2);
    expect(line()!.querySelector('.missing')).not.toBeNull();
    expect(text(line())).not.toContain('Klasa 5 SP');

    host.form.controls.sex.setValue('male');
    host.form.controls.studentName.setValue('Jan Kowalski');
    fixture.detectChanges();

    expect(missing()).toBe(0);
    expect(line()!.querySelector('.missing')).toBeNull();
  });

  it('keeps the content in the DOM while collapsed, so its controls keep their state', () => {
    const input: HTMLInputElement = root().querySelector('input.student')!;

    collapse();

    expect(root().querySelector('input.student')).toBe(input);
    expect(input.value).toBe('Jan Kowalski');
  });
});
