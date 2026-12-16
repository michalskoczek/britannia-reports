import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PdfPreviewService } from './pdf-preview.service';

describe('PdfPreviewService', () => {
  let service: PdfPreviewService;

  beforeEach(() => {
    service = TestBed.inject(PdfPreviewService);
  });

  it('offers nothing until a report registers', () => {
    expect(service.available()).toBeFalse();
    expect(service.definition()).toBeNull();
  });

  it('follows the registered definition, and the last registration wins', () => {
    const first: WritableSignal<unknown | null> = signal({ content: ['a'] });
    const second: WritableSignal<unknown | null> = signal(null);

    service.register(first);

    expect(service.available()).toBeTrue();
    expect(service.definition()).toEqual({ content: ['a'] });

    first.set({ content: ['b'] });

    expect(service.definition()).toEqual({ content: ['b'] });

    service.register(second);

    expect(service.available()).toBeTrue();
    expect(service.definition()).toBeNull();
  });

  it('offers nothing again once cleared', () => {
    service.register(signal({ content: ['a'] }));
    service.clear();

    expect(service.available()).toBeFalse();
    expect(service.definition()).toBeNull();
  });

  it('keeps a newer registration when an older report clears its own', () => {
    const older: WritableSignal<unknown | null> = signal({ content: ['old'] });
    const newer: WritableSignal<unknown | null> = signal({ content: ['new'] });

    service.register(older);
    service.register(newer);
    service.clear(older);

    expect(service.available()).toBeTrue();
    expect(service.definition()).toEqual({ content: ['new'] });

    service.clear(newer);

    expect(service.available()).toBeFalse();
  });
});
