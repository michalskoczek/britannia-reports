import { ComponentFixture, TestBed } from '@angular/core/testing';
import { translateTestingProviders } from '../../testing/translate-testing';
import { ButtonComponent } from './button.component';

describe('ButtonComponent', () => {
  let fixture: ComponentFixture<ButtonComponent>;

  const button = (): HTMLButtonElement => fixture.nativeElement.querySelector('button');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ButtonComponent],
      providers: [...translateTestingProviders],
    }).compileComponents();

    fixture = TestBed.createComponent(ButtonComponent);
    fixture.componentRef.setInput('translateKey', 'auth.signInWithGoogle');
    fixture.componentRef.setInput('icon', 'login');
  });

  it('shows its icon and is not busy by default', () => {
    fixture.detectChanges();

    expect(button().querySelector('mat-icon')?.textContent?.trim()).toBe('login');
    expect(button().querySelector('mat-progress-spinner')).toBeNull();
    expect(button().getAttribute('aria-busy')).toBeNull();
  });

  it('shows a spinner instead of the icon while loading', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(button().querySelector('mat-progress-spinner')).not.toBeNull();
    expect(button().querySelector('mat-icon')).toBeNull();
    expect(button().getAttribute('aria-busy')).toBe('true');
  });

  it('leaves disabling to the caller', () => {
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    expect(button().disabled).toBeFalse();
  });

  it('fills its container on a phone by default', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement).toHaveClass('phone-full');
    expect(button()).toHaveClass('button--phone-full');
  });

  it('keeps its own width on a phone when the caller opts out', () => {
    fixture.componentRef.setInput('phoneWidth', 'auto');
    fixture.detectChanges();

    expect(fixture.nativeElement).not.toHaveClass('phone-full');
    expect(button()).not.toHaveClass('button--phone-full');
  });
});
