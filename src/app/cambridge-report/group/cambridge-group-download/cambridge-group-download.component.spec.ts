import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { unzipSync } from 'fflate';
import { translateTestingProviders } from '../../../shared/testing/translate-testing';
import { CambridgeGroup } from '../cambridge-group';
import { CambridgeReportValue, ImportedCambridgeStudent } from '../../../model/cambridge-import.interface';
import { CambridgeGroupDownloadComponent, RENDER_PDF_BYTES, SAVE_FILE } from './cambridge-group-download.component';

const student = (index: number, name: string | null): ImportedCambridgeStudent =>
  ({ row: index + 2, warnings: [], report: { studentName: name } as CambridgeReportValue }) as ImportedCambridgeStudent;

/** A group of four: Anna (reviewed), Jan, Ola (skipped) and a student without a name. */
const makeGroup = (): CambridgeGroup => {
  const group = new CambridgeGroup('klasa 5.csv', [
    student(0, 'Anna Nowak'),
    student(1, 'Jan Kot'),
    student(2, 'Ola Lis'),
    student(3, null),
  ]);
  let current: CambridgeReportValue = group.reports()[0];

  group.connect({
    readReport: () => current,
    writeReport: (report: CambridgeReportValue) => (current = report),
    buildPdf: () =>
      current.studentName
        ? { definition: { content: [current.studentName] }, fileName: current.studentName.replace(' ', '-') }
        : null,
  });
  group.approve();
  group.select(2);
  group.skip();

  return group;
};

describe('CambridgeGroupDownloadComponent', () => {
  let fixture: ComponentFixture<CambridgeGroupDownloadComponent>;
  let dialogRef: { close: jasmine.Spy; disableClose: boolean | undefined };
  let render: jasmine.Spy<(definition: unknown) => Promise<Uint8Array>>;
  let save: jasmine.Spy<(blob: Blob, name: string) => void>;

  const element = (): HTMLElement => fixture.nativeElement;
  const text = (selector: string): string => element().querySelector(selector)?.textContent?.trim() ?? '';
  const click = (selector: string): void => {
    element().querySelector<HTMLButtonElement>(`${selector} button`)!.click();
    fixture.detectChanges();
  };
  const settle = async (): Promise<void> => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    dialogRef = { close: jasmine.createSpy('close'), disableClose: undefined };
    render = jasmine
      .createSpy('render')
      .and.callFake((definition: unknown) => Promise.resolve(new TextEncoder().encode(JSON.stringify(definition))));
    save = jasmine.createSpy('save');

    await TestBed.configureTestingModule({
      imports: [CambridgeGroupDownloadComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: MAT_DIALOG_DATA, useValue: { group: makeGroup() } },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: RENDER_PDF_BYTES, useValue: render },
        { provide: SAVE_FILE, useValue: save },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CambridgeGroupDownloadComponent);
    fixture.detectChanges();
  });

  it('counts the reports it will make, and who gets none, leaving out lines with 0', () => {
    const lines: string[] = Array.from(element().querySelectorAll('.download-line')).map(
      (line: Element) =>
        `${line.querySelector('.download-line-text')!.textContent!.trim()} ${line.querySelector('.download-line-count')!.textContent!.trim()}`
    );

    expect(text('.download-title')).toBe('cambridgeGroup.download.title.confirm.few');
    expect(lines).toEqual([
      'cambridgeGroup.download.lines.reviewed 1',
      'cambridgeGroup.download.lines.toReview 1',
      'cambridgeGroup.download.lines.skipped 1',
      'cambridgeGroup.download.lines.unnamed 1',
    ]);
  });

  it('offers ZIP first and separate files as the other format', () => {
    const radios = Array.from(element().querySelectorAll<HTMLInputElement>('.download-format input'));

    expect(radios.map((radio) => radio.value)).toEqual(['zip', 'files']);
    expect(radios[0].checked).toBeTrue();
  });

  it('shows who is being made and how far it is, and cannot be dismissed meanwhile', async () => {
    let finish!: (bytes: Uint8Array) => void;
    render.and.returnValue(new Promise<Uint8Array>((resolve) => (finish = resolve)));

    click('.download-start');

    expect(text('.download-current')).toBe('cambridgeGroup.download.current');
    expect(text('.download-count')).toBe('cambridgeGroup.download.count');
    expect(dialogRef.disableClose).toBeTrue();
    expect(element().querySelector('.download-close')).toBeNull();

    finish(new Uint8Array([1]));
    await settle();
  });

  it('makes a ZIP of the named, non-skipped students and downloads it on the click', async () => {
    click('.download-start');
    await settle();

    expect(render.calls.allArgs()).toEqual([[{ content: ['Anna Nowak'] }], [{ content: ['Jan Kot'] }]]);
    expect(text('.download-title')).toBe('cambridgeGroup.download.title.done');
    expect(text('.download-file-name')).toBe('Raporty_Cambridge_klasa 5.zip');
    expect(text('.download-save')).toContain('cambridgeGroup.download.saveZip');
    expect(dialogRef.disableClose).toBeFalse();
    expect(save).not.toHaveBeenCalled();

    click('.download-save');

    expect(save).toHaveBeenCalledOnceWith(jasmine.any(Blob), 'Raporty_Cambridge_klasa 5.zip');
    const blob: Blob = save.calls.mostRecent().args[0];
    const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(entries)).toEqual(['Anna-Nowak.pdf', 'Jan-Kot.pdf']);
  });

  it('downloads separate files when chosen', async () => {
    element().querySelectorAll<HTMLInputElement>('.download-format input')[1].click();
    fixture.detectChanges();
    click('.download-start');
    await settle();

    expect(text('.download-file-name')).toBe('cambridgeGroup.download.files.few');
    expect(text('.download-save')).toContain('cambridgeGroup.download.saveFiles.few');

    click('.download-save');

    expect(save.calls.allArgs().map((args) => [args[0].type, args[1]])).toEqual([
      ['application/pdf', 'Anna-Nowak.pdf'],
      ['application/pdf', 'Jan-Kot.pdf'],
    ]);
  });

  it('stops before the next file on "Przerwij" and can start again', async () => {
    let finish!: (bytes: Uint8Array) => void;
    render.and.returnValue(new Promise<Uint8Array>((resolve) => (finish = resolve)));

    click('.download-start');
    await new Promise((resolve) => setTimeout(resolve));
    click('.download-stop');
    finish(new Uint8Array([1]));
    await settle();

    expect(render).toHaveBeenCalledTimes(1);
    expect(text('.download-title')).toBe('cambridgeGroup.download.title.cancelled');
    expect(dialogRef.disableClose).toBeFalse();

    render.and.resolveTo(new Uint8Array([1]));
    click('.download-retry');
    await settle();

    expect(text('.download-title')).toBe('cambridgeGroup.download.title.done');
    // pdfmake writes into a definition it renders, so the second run must not get the used object.
    expect(render.calls.argsFor(1)[0]).not.toBe(render.calls.argsFor(0)[0]);
    expect(render.calls.argsFor(1)[0]).toEqual({ content: ['Anna Nowak'] });
  });

  it('shows the failed state when a PDF cannot be made', async () => {
    spyOn(console, 'error');
    render.and.rejectWith(new Error('pdfmake'));

    click('.download-start');
    await settle();

    expect(text('.download-title')).toBe('cambridgeGroup.download.title.failed');
    expect(element().querySelector('[role="alert"]')).not.toBeNull();
    expect(element().querySelector('.download-retry')).not.toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  it('opens in the failed state when a PDF cannot be built, and can start again', async () => {
    spyOn(console, 'error');
    const group: CambridgeGroup = TestBed.inject(MAT_DIALOG_DATA).group;
    const collect = spyOn(group, 'collectPdfs').and.throwError(new Error('builder'));

    fixture = TestBed.createComponent(CambridgeGroupDownloadComponent);
    fixture.detectChanges();

    expect(text('.download-title')).toBe('cambridgeGroup.download.title.failed');
    expect(text('[role="alert"]')).toBe('cambridgeGroup.download.failedGroupMessage');

    collect.and.callThrough();
    click('.download-retry');
    await settle();

    expect(text('.download-title')).toBe('cambridgeGroup.download.title.done');
    expect(render).toHaveBeenCalledTimes(2);
  });

  it('closes from the done state without downloading', async () => {
    click('.download-start');
    await settle();
    click('.download-back');

    expect(dialogRef.close).toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
});
