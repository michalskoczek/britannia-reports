import { pluralForm } from './plural-form';

describe('pluralForm', () => {
  it('follows the Polish rule', () => {
    expect(pluralForm(1)).toBe('one');
    expect([2, 3, 4, 22, 104].map(pluralForm)).toEqual(['few', 'few', 'few', 'few', 'few']);
    expect([0, 5, 11, 12, 14, 20, 112].map(pluralForm)).toEqual(['many', 'many', 'many', 'many', 'many', 'many', 'many']);
  });
});
