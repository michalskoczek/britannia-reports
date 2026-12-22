import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PdfDownload, PdfDownloadService } from './pdf-download.service';

describe('PdfDownloadService', () => {
  let service: PdfDownloadService;

  const offer = (missingMessage = ''): PdfDownload => ({
    disabled: missingMessage !== '',
    missingMessage,
    download: () => undefined,
  });

  beforeEach(() => {
    service = TestBed.inject(PdfDownloadService);
  });

  it('offers nothing until a report registers', () => {
    expect(service.current()).toBeNull();
  });

  it('follows the registered download, and the last registration wins', () => {
    const first: WritableSignal<PdfDownload | null> = signal<PdfDownload | null>(offer('first'));
    const second: WritableSignal<PdfDownload | null> = signal<PdfDownload | null>(offer('second'));

    service.register(first);

    expect(service.current()!.missingMessage).toBe('first');

    first.set(null);

    expect(service.current()).toBeNull();

    service.register(second);

    expect(service.current()!.missingMessage).toBe('second');
  });

  it('offers nothing again once cleared', () => {
    service.register(signal(offer()));
    service.clear();

    expect(service.current()).toBeNull();
  });

  it('keeps a newer registration when an older report clears its own', () => {
    const older: WritableSignal<PdfDownload | null> = signal<PdfDownload | null>(offer('older'));
    const newer: WritableSignal<PdfDownload | null> = signal<PdfDownload | null>(offer('newer'));

    service.register(older);
    service.register(newer);
    service.clear(older);

    expect(service.current()!.missingMessage).toBe('newer');

    service.clear(newer);

    expect(service.current()).toBeNull();
  });
});
