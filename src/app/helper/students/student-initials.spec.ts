import { studentInitials } from './student-initials';

describe('studentInitials', () => {
  it('takes the first and the last word', () => {
    expect(studentInitials('Jan Kowalski')).toBe('JK');
    expect(studentInitials('Jan Maria Kowalski')).toBe('JK');
  });

  it('copes with one word, extra spaces and nothing', () => {
    expect(studentInitials('łucja')).toBe('Ł');
    expect(studentInitials('  Jan   Kowalski ')).toBe('JK');
    expect(studentInitials('')).toBe('');
  });
});
