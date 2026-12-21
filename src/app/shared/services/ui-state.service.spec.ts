import { TestBed } from '@angular/core/testing';
import { PDF_PREVIEW_COLLAPSED, REPORT_NAV_EXPANDED, UiStateService } from './ui-state.service';

describe('UiStateService', () => {
  let store: UiStateService;

  beforeEach(() => {
    localStorage.clear();
    store = TestBed.inject(UiStateService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('returns what was written, both ways', () => {
    store.writeFlag(REPORT_NAV_EXPANDED, false);
    store.writeFlag(PDF_PREVIEW_COLLAPSED, true);

    expect(store.readFlag(REPORT_NAV_EXPANDED, true)).toBeFalse();
    expect(store.readFlag(PDF_PREVIEW_COLLAPSED, false)).toBeTrue();
    expect(localStorage.getItem(REPORT_NAV_EXPANDED)).toBe('false');
    expect(localStorage.getItem(PDF_PREVIEW_COLLAPSED)).toBe('true');
  });

  it('falls back when nothing is stored', () => {
    expect(store.readFlag(REPORT_NAV_EXPANDED, true)).toBeTrue();
    expect(store.readFlag(REPORT_NAV_EXPANDED, false)).toBeFalse();
  });

  it('falls back when the stored text is neither true nor false', () => {
    localStorage.setItem(PDF_PREVIEW_COLLAPSED, 'yes');

    expect(store.readFlag(PDF_PREVIEW_COLLAPSED, true)).toBeTrue();
    expect(store.readFlag(PDF_PREVIEW_COLLAPSED, false)).toBeFalse();
  });

  it('falls back when reading throws', () => {
    spyOn(Storage.prototype, 'getItem').and.throwError('SecurityError');

    expect(store.readFlag(REPORT_NAV_EXPANDED, true)).toBeTrue();
  });

  it('drops the write when writing throws', () => {
    spyOn(Storage.prototype, 'setItem').and.throwError('QuotaExceededError');

    expect(() => store.writeFlag(REPORT_NAV_EXPANDED, false)).not.toThrow();
  });
});
