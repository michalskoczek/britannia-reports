import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';

import { DateComponent } from './date.component';
import { translateTestingProviders } from '../../../testing/translate-testing';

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
