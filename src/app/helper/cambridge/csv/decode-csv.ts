/**
 * The text of a CSV file. The spreadsheet exports UTF-8, but a file re-saved by Excel on a Polish
 * Windows is Windows-1250; read as UTF-8 it would turn every Polish letter into "\uFFFD" without a
 * word. So UTF-8 is tried strictly and Windows-1250 is the fallback, the only other encoding the
 * school's files come in.
 */
export const decodeCsv = (bytes: ArrayBuffer): string => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1250').decode(bytes);
  }
};
