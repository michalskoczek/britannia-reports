import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { GradeScaleComponent } from './grade-scale.component';
import { GradeScaleOpener } from './grade-scale-opener.service';

describe('GradeScaleOpener', () => {
  it('opens the scale in a dialog named by its title', () => {
    const open = jasmine.createSpy('open');
    TestBed.configureTestingModule({ providers: [{ provide: MatDialog, useValue: { open } }] });

    TestBed.inject(GradeScaleOpener).open();

    expect(open).toHaveBeenCalledOnceWith(
      GradeScaleComponent,
      jasmine.objectContaining({ ariaLabelledBy: 'grade-scale-title' }),
    );
  });
});
