/** `anna.nowak@britannia.pl` gives `AN`. The session carries no display name, so the address is all there is. */
export const emailInitials = (email: string): string =>
  email
    .split('@')[0]
    .split(/[._+-]+/)
    .filter((part: string) => part.length > 0)
    .slice(0, 2)
    .map((part: string) => part[0].toUpperCase())
    .join('');
