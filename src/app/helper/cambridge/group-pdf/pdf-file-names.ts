/** Characters Windows, macOS or Linux refuse in a file name, plus control characters. */
// eslint-disable-next-line no-control-regex
const REFUSED_CHARACTERS = /[\\/:*?"<>|\u0000-\u001f]/g;

/** A name a file system accepts: refused characters become `_`, trailing dots and spaces go. */
export const safeFileName = (name: string): string =>
  name
    .replace(REFUSED_CHARACTERS, '_')
    .trim()
    .replace(/[. ]+$/, '');

/**
 * The `.pdf` names of one download, in the same order. A repeated name gets ` (2)`, ` (3)` and so
 * on, compared without case, because Windows and macOS treat `Anna.pdf` and `anna.pdf` as one file
 * and a ZIP holding both would lose one when unpacked there.
 */
export const uniquePdfNames = (fileNames: string[]): string[] => {
  const taken = new Set<string>();

  return fileNames.map((fileName) => {
    const base = safeFileName(fileName) || 'raport';
    let name = `${base}.pdf`;
    for (let copy = 2; taken.has(name.toLowerCase()); copy++) {
      name = `${base} (${copy}).pdf`;
    }
    taken.add(name.toLowerCase());
    return name;
  });
};

/** The ZIP's name: `Raporty_Cambridge_<CSV name without its extension>.zip`. */
export const zipFileName = (csvFileName: string): string => {
  const base = safeFileName(csvFileName.replace(/\.[^.]*$/, ''));
  return base ? `Raporty_Cambridge_${base}.zip` : 'Raporty_Cambridge.zip';
};
