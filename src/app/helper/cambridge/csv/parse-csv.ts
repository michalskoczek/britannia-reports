const BOM = '﻿';
const QUOTE = '"';

/**
 * The separator, read from the header row: a comma, else a semicolon (a file re-saved with Polish
 * regional settings), else a tab. The header holds only column names, so it needs no quoting rules.
 */
const detectSeparator = (text: string): string => {
  const headerEnd: number = text.search(/\r?\n/);
  const header: string = headerEnd === -1 ? text : text.slice(0, headerEnd);

  if (header.includes(',')) {
    return ',';
  }

  if (header.includes(';')) {
    return ';';
  }

  return '\t';
};

/**
 * Reads CSV text into records of fields (RFC 4180): quoted fields may hold the separator, line
 * breaks and doubled quotes; lines end in CRLF or LF; a leading BOM and a trailing empty line are
 * dropped. Fields are returned as written: trimming is the reader's job.
 */
export const parseCsv = (text: string): string[][] => {
  const source: string = text.startsWith(BOM) ? text.slice(BOM.length) : text;
  const separator: string = detectSeparator(source);
  const records: string[][] = [];
  let record: string[] = [];
  let field = '';
  let quoted = false;
  let index = 0;

  const endField = (): void => {
    record.push(field);
    field = '';
  };

  const endRecord = (): void => {
    endField();
    records.push(record);
    record = [];
  };

  while (index < source.length) {
    const char: string = source[index];

    if (quoted) {
      if (char === QUOTE && source[index + 1] === QUOTE) {
        field += QUOTE;
        index += 2;
        continue;
      }

      if (char === QUOTE) {
        quoted = false;
      } else {
        field += char;
      }

      index += 1;
      continue;
    }

    if (char === QUOTE && field === '') {
      quoted = true;
    } else if (char === separator) {
      endField();
    } else if (char === '\r' && source[index + 1] === '\n') {
      endRecord();
      index += 1;
    } else if (char === '\n' || char === '\r') {
      endRecord();
    } else {
      field += char;
    }

    index += 1;
  }

  if (field !== '' || record.length > 0) {
    endRecord();
  }

  while (records.length > 0 && records[records.length - 1].every((value: string) => value === '')) {
    records.pop();
  }

  return records;
};
