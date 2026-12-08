import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SelectComponent } from './select.component';
import { translateTestingProviders } from '../../../testing/translate-testing';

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
});
