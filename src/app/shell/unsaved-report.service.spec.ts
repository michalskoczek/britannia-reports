import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { UnsavedCopy, UnsavedReportService } from './unsaved-report.service';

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

  describe('dialog copy', () => {
    const templateCopy: UnsavedCopy = {
      titleKey: 'unsavedTemplate.title',
      messageKey: 'unsavedTemplate.message',
      stayKey: 'unsavedTemplate.stay',
      leaveKey: 'unsavedTemplate.leave',
    };

    const openedWith = (): Record<string, unknown> =>
      (open.calls.mostRecent().args[1] as { data: Record<string, unknown> }).data;

    it('words the prompt for a report by default', async () => {
      form.markAsDirty();
      answer(false);

      await service.confirmLeave();

      expect(openedWith()).toEqual(
        jasmine.objectContaining({
          titleKey: 'unsavedReport.title',
          messageKey: 'unsavedReport.message',
          confirmKey: 'unsavedReport.leave',
          cancelKey: 'unsavedReport.stay',
        })
      );
    });

    it('uses the copy the registering surface brings', async () => {
      service.register(() => form, templateCopy);
      form.markAsDirty();
      answer(false);

      await service.confirmLeave();

      expect(openedWith()).toEqual(
        jasmine.objectContaining({
          titleKey: 'unsavedTemplate.title',
          messageKey: 'unsavedTemplate.message',
          confirmKey: 'unsavedTemplate.leave',
          cancelKey: 'unsavedTemplate.stay',
        })
      );
    });

    it('reads copy given as a function each time the prompt opens', async () => {
      let current: UnsavedCopy = templateCopy;
      service.register(() => form, () => current);
      form.markAsDirty();
      answer(false);

      await service.confirmLeave();
      expect(openedWith()).toEqual(jasmine.objectContaining({ titleKey: 'unsavedTemplate.title' }));

      current = { titleKey: 'cambridgeGroup.leave.title', messageKey: 'm', stayKey: 's', leaveKey: 'l' };
      await service.confirmLeave();
      expect(openedWith()).toEqual(jasmine.objectContaining({ titleKey: 'cambridgeGroup.leave.title' }));
    });

    it('goes back to the report copy after a clear and a plain register', async () => {
      service.register(() => form, templateCopy);
      service.clear();
      service.register(() => form);
      form.markAsDirty();
      answer(false);

      await service.confirmLeave();

      expect(openedWith()).toEqual(jasmine.objectContaining({ titleKey: 'unsavedReport.title' }));
    });
  });
});
