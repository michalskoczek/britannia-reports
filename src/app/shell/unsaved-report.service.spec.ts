import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { UnsavedReportService } from './unsaved-report.service';

describe('UnsavedReportService', () => {
  let service: UnsavedReportService;
  let form: FormGroup;
  let open: jasmine.Spy;

  /** What the dialog closes with: `undefined` stands for Escape and the backdrop. */
  const answer = (value: boolean | undefined): void => {
    open.and.returnValue({ afterClosed: () => of(value) });
  };

  beforeEach(() => {
    open = jasmine.createSpy('open');
    TestBed.configureTestingModule({ providers: [{ provide: MatDialog, useValue: { open } }] });

    service = TestBed.inject(UnsavedReportService);
    form = new FormGroup({ studentName: new FormControl('') });
    service.register(() => form);
  });

  it('lets a pristine report go without a prompt', async () => {
    expect(await service.confirmLeave()).toBeTrue();
    expect(open).not.toHaveBeenCalled();
  });

  it('does not count a value written by the app', async () => {
    form.patchValue({ studentName: 'Jan Testowy' });

    expect(await service.confirmLeave()).toBeTrue();
    expect(open).not.toHaveBeenCalled();
  });

  it('asks about a dirty report and stays on anything but a confirm', async () => {
    form.markAsDirty();

    for (const refusal of [false, undefined]) {
      answer(refusal);

      expect(await service.confirmLeave()).toBeFalse();
      expect(form.dirty).toBeTrue();
    }

    expect(open).toHaveBeenCalledTimes(2);
  });

  it('leaves on a confirm but keeps the report unsaved until the leave happens', async () => {
    form.markAsDirty();
    answer(true);

    expect(await service.confirmLeave()).toBeTrue();
    expect(form.dirty).toBeTrue();

    expect(await service.confirmLeave()).toBeTrue();
    expect(open).toHaveBeenCalledTimes(2);
  });

  it('does not ask again once the leave is released', async () => {
    form.markAsDirty();
    answer(true);

    expect(await service.confirmLeave()).toBeTrue();
    service.release();

    expect(await service.confirmLeave()).toBeTrue();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('has nothing to ask about once the report is cleared', async () => {
    form.markAsDirty();
    service.clear();

    expect(await service.confirmLeave()).toBeTrue();
    expect(open).not.toHaveBeenCalled();
  });
});
