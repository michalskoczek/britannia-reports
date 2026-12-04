import { emailInitials } from './email-initials';

describe('emailInitials', () => {
  it('takes the first letters of the first two parts of the address', () => {
    expect(emailInitials('anna.nowak@britannia.pl')).toBe('AN');
    expect(emailInitials('jan_maria.kowalski@britannia.pl')).toBe('JM');
  });

  it('gives one letter for an address with one part', () => {
    expect(emailInitials('biuro@britannia.pl')).toBe('B');
  });

  it('ignores separators with nothing around them', () => {
    expect(emailInitials('.anna..nowak.@britannia.pl')).toBe('AN');
  });
});
