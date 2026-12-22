import { TestBed } from '@angular/core/testing';
import { DateAdapter } from '@angular/material/core';
import { provideMomentDateAdapter } from '@angular/material-moment-adapter';
import { Moment } from 'moment';

import { MY_FORMATS } from './app.config';

describe('MY_FORMATS', () => {
  let adapter: DateAdapter<Moment>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideMomentDateAdapter(MY_FORMATS)] });
    adapter = TestBed.inject<DateAdapter<Moment>>(DateAdapter);
  });

  for (const text of ['05.03.2026', '30.01.2026']) {
    it(`reads ${text} in the order it is displayed`, () => {
      const parsed = adapter.parse(text, MY_FORMATS.parse.dateInput)!;

      expect(parsed.isValid()).toBeTrue();
      expect(adapter.format(parsed, MY_FORMATS.display.dateInput)).toBe(text);
    });
  }

  it('reads the first number as the day', () => {
    const parsed = adapter.parse('05.03.2026', MY_FORMATS.parse.dateInput)!;

    expect([parsed.date(), parsed.month() + 1, parsed.year()]).toEqual([5, 3, 2026]);
  });
});
