/** `Jan Maria Kowalski` gives `JK`: the first and the last word. */
export const studentInitials = (studentName: string): string => {
  const words: string[] = studentName.split(/\s+/).filter((word: string) => word.length > 0);
  const ends: string[] = words.length > 1 ? [words[0], words[words.length - 1]] : words;

  return ends.map((word: string) => word[0].toUpperCase()).join('');
};
