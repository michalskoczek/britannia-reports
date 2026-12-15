import { CambridgeCsvResult, ImportedCambridgeStudent } from '../../../model/cambridge-import.interface';
import { A2_B1_CSV, B2_C1_CSV, YLE_CSV } from '../../../shared/testing/cambridge-csv-fixtures';
import { WARNING_KEYS } from './match-options';
import { CSV_ERROR_KEYS, emptyCambridgeReport, readCambridgeCsv } from './read-cambridge-csv';

const JUNE_10 = new Date(2026, 5, 10);
const JUNE_12 = new Date(2026, 5, 12);
const TAKE_EXAM = 'Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.';

const studentsOf = (text: string): ImportedCambridgeStudent[] => {
  const result: CambridgeCsvResult = readCambridgeCsv(text);

  if (!result.ok) {
    throw new Error(`Expected the file to be read, got ${result.errorKey}`);
  }

  return result.students;
};

const errorOf = (text: string): string | null => {
  const result: CambridgeCsvResult = readCambridgeCsv(text);

  return result.ok ? null : result.errorKey;
};

describe('readCambridgeCsv', () => {
  describe('the YLE export', () => {
    it('reads two students with their own exam types and courses', () => {
      const [anna, asia] = studentsOf(YLE_CSV);

      expect(anna.row).toBe(2);
      expect(anna.report.studentName).toBe('Anna Alaniak');
      expect(anna.report.typeOfExam).toBe('Cambridge STARTERS');
      expect(anna.report.course).toBe('English Amethysts 4 / A1.1');
      expect(asia.row).toBe(3);
      expect(asia.report.typeOfExam).toBe('Cambridge MOVERS');
      expect(asia.report.course).toBe('English Amethysts 5 / A1.2');
    });

    it('fills the three YLE skills, Reading into reading and writing', () => {
      const [anna] = studentsOf(YLE_CSV);

      expect(anna.report.listeningA1Array).toEqual([{ date: JUNE_10, score: 65, result: 'Już niewiele Ci brakuje!' }]);
      expect(anna.report.writingAndReadingA1Array).toEqual([
        { date: JUNE_10, score: 96, result: 'Brawo! Możesz śmiało zdawać!' },
      ]);
      expect(anna.report.speakingA1Array).toEqual([
        { date: JUNE_10, score: 53.3, result: 'Jeszcze warto trochę popracować.' },
      ]);
      expect(anna.report.listeningA2B1Array).toEqual([]);
      expect(anna.report.readingB2C1Array).toEqual([]);
    });

    it('reads the shared fields, the comment and the recommendation', () => {
      const [anna] = studentsOf(YLE_CSV);

      expect(anna.report.date).toEqual(JUNE_10);
      expect(anna.report.teachers).toEqual(['Regina Raczyńska']);
      expect(anna.report.signature).toBe('Regina Raczyńska');
      expect(anna.report.comments).toEqual(['Świetna praca, tak trzymaj!']);
      expect(anna.report.examRecommendationOptions).toBe('3');
      expect(anna.report.examRecommendationResult).toBe('Cambridge STARTERS.');
    });

    it('leaves the class empty and lists it with the original text', () => {
      const [anna, asia] = studentsOf(YLE_CSV);

      expect(anna.report.class).toBeNull();
      expect(anna.warnings).toEqual([{ field: WARNING_KEYS.class, original: '3b' }]);
      expect(asia.warnings).toEqual([{ field: WARNING_KEYS.class, original: '3a' }]);
    });
  });

  describe('the A2-B1 export', () => {
    it('fills the four A2-B1 skills, keeping a Reading held on another day', () => {
      const [zuza] = studentsOf(A2_B1_CSV);

      expect(zuza.report.typeOfExam).toBe('Cambridge A2 Key for Schools');
      expect(zuza.report.listeningA2B1Array).toEqual([
        { date: JUNE_10, score: 60, result: 'Już niewiele Ci brakuje!' },
      ]);
      expect(zuza.report.readingA2B1Array).toEqual([{ date: JUNE_12, score: 70, result: 'Jesteś na dobrej drodze!' }]);
      expect(zuza.report.writingA2B1Array).toEqual([
        { date: JUNE_10, score: 90, result: 'Brawo! Możesz śmiało zdawać!' },
      ]);
    });

    it('keeps an unmarked Speaking as its date with no score and no decision, never 0%', () => {
      const [zuza] = studentsOf(A2_B1_CSV);

      expect(zuza.report.speakingA2B1Array).toEqual([{ date: JUNE_10, score: null, result: null }]);
    });

    it('matches the recommended exam with its abbreviation', () => {
      const [zuza] = studentsOf(A2_B1_CSV);

      expect(zuza.report.examRecommendationResult).toBe('Cambridge A2 Key for Schools (KET).');
      expect(zuza.report.course).toBe('English Emeralds 6 / A2.1');
      expect(zuza.warnings).toEqual([{ field: WARNING_KEYS.class, original: '5a' }]);
    });
  });

  describe('the B2-C1 export', () => {
    it('fills the five B2-C1 skills', () => {
      const [ewa] = studentsOf(B2_C1_CSV);

      expect(ewa.report.typeOfExam).toBe('Cambridge B2 First for Schools');
      expect(ewa.report.listeningB2C1Array).toEqual([
        { date: JUNE_10, score: 80, result: 'Kciuk w górę! Powinno Ci dobrze pójść!' },
      ]);
      expect(ewa.report.readingB2C1Array[0].score).toBe(100);
      expect(ewa.report.useOfEnglishB2C1Array).toEqual([
        { date: JUNE_10, score: 50, result: 'Jeszcze warto trochę popracować.' },
      ]);
      expect(ewa.report.writingB2C1Array[0].score).toBe(50);
      expect(ewa.report.speakingB2C1Array[0].result).toBe('Brawo! Możesz śmiało zdawać!');
      expect(ewa.report.examRecommendationResult).toBe('Cambridge B2 First for Schools (FCE).');
    });
  });

  it('gives a complete report: every other control at its form default', () => {
    const [anna] = studentsOf(YLE_CSV);

    expect(Object.keys(anna.report).sort()).toEqual(Object.keys(emptyCambridgeReport()).sort());
    expect(anna.report.name).toBeNull();
    expect(anna.report.ownEducationMaterial).toBeFalse();
    expect(anna.report.recommendations).toEqual([]);
  });

  describe('tolerance', () => {
    const HEADER = 'Imie_nazwisko,Data,Rodzaj_egzaminu,Listening_data,Listening_wynik,Listening_decyzja';

    it('ignores an unknown column', () => {
      const [student] = studentsOf(`Nowa_kolumna,${HEADER}\nx,Ola Lis,2026-06-10,STARTERS,2026-06-10,70,`);

      expect(student.report.studentName).toBe('Ola Lis');
      expect(student.warnings).toEqual([]);
    });

    it('skips a row without a name, keeping the spreadsheet row numbers', () => {
      const students = studentsOf(`${HEADER}\n,2026-06-10,STARTERS,,,\nOla Lis,2026-06-10,STARTERS,,,`);

      expect(students.length).toBe(1);
      expect(students[0].row).toBe(3);
    });

    it('reads a score of 0 as 0% and proposes its decision; an empty one stays empty', () => {
      const [zero, empty] = studentsOf(
        `${HEADER}\nOla Lis,2026-06-10,STARTERS,2026-06-10,0,\nJan Lis,2026-06-10,STARTERS,2026-06-10,,`
      );

      expect(zero.report.listeningA1Array).toEqual([
        { date: JUNE_10, score: 0, result: 'Jeszcze warto trochę popracować.' },
      ]);
      expect(empty.report.listeningA1Array).toEqual([{ date: JUNE_10, score: null, result: null }]);
    });

    it('warns on an unmatched score and decision with the part they belong to', () => {
      const [student] = studentsOf(`${HEADER}\nOla Lis,2026-06-10,STARTERS,2026-06-10,abc,Poziom osiągnięty`);

      expect(student.report.listeningA1Array).toEqual([{ date: JUNE_10, score: null, result: null }]);
      expect(student.warnings).toEqual([
        { field: WARNING_KEYS.score, original: 'abc', part: 'Listening' },
        { field: WARNING_KEYS.decision, original: 'Poziom osiągnięty', part: 'Listening' },
      ]);
    });

    it('lists the scores of a student without an exam type, so they are not lost', () => {
      const [student] = studentsOf(`${HEADER}\nOla Lis,2026-06-10,,2026-06-10,70,`);

      expect(student.report.listeningA1Array).toEqual([]);
      expect(student.warnings).toEqual([{ field: WARNING_KEYS.score, original: '70', part: 'Listening' }]);
    });

    it('creates no tests for an unknown exam type and lists it with its scores', () => {
      const [student] = studentsOf(`${HEADER}\nOla Lis,2026-06-10,IELTS,2026-06-10,70,`);

      expect(student.report.typeOfExam).toBeNull();
      expect(student.report.listeningA1Array).toEqual([]);
      expect(student.warnings).toEqual([
        { field: WARNING_KEYS.typeOfExam, original: 'IELTS' },
        { field: WARNING_KEYS.score, original: '70', part: 'Listening' },
      ]);
    });

    it('leaves an unreadable part date empty instead of taking the report date', () => {
      const [student] = studentsOf(`${HEADER}\nOla Lis,2026-06-10,STARTERS,12.06.2026,70,`);

      expect(student.report.listeningA1Array[0].date).toBeNull();
      expect(student.warnings).toEqual([{ field: WARNING_KEYS.date, original: '12.06.2026', part: 'Listening' }]);
    });

    it('takes the report date for a part without a date of its own', () => {
      const [student] = studentsOf(`${HEADER}\nOla Lis,2026-06-10,STARTERS,,70,`);

      expect(student.report.listeningA1Array[0].date).toEqual(JUNE_10);
    });

    it('ignores the recommended exam unless the recommendation is to take the exam', () => {
      const header = 'Imie_nazwisko,Listening_wynik,Rekomendacja,Rekomendowany_poziom';
      const notThisYear =
        'Nie rekomenduję wzięcia udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.';
      const [later, takeExam] = studentsOf(`${header}\nOla Lis,,${notThisYear},MOVERS\nJan Lis,,${TAKE_EXAM},MOVERS`);

      expect(later.report.examRecommendationOptions).toBe('2');
      expect(later.report.examRecommendationResult).toBeNull();
      expect(takeExam.report.examRecommendationResult).toBe('Cambridge MOVERS.');
      expect(later.warnings).toEqual([]);
    });

    it('lists the recommended exam when the recommendation is empty or unrecognised', () => {
      const header = 'Imie_nazwisko,Listening_wynik,Rekomendacja,Rekomendowany_poziom';
      const [empty, typo] = studentsOf(`${header}\nOla Lis,,,MOVERS\nJan Lis,,Rekomenduje,MOVERS`);

      expect(empty.warnings).toEqual([{ field: WARNING_KEYS.recommendedExam, original: 'MOVERS' }]);
      expect(typo.warnings).toEqual([
        { field: WARNING_KEYS.recommendation, original: 'Rekomenduje' },
        { field: WARNING_KEYS.recommendedExam, original: 'MOVERS' },
      ]);
    });

    it('reads a file re-saved with a semicolon and a BOM', () => {
      const [student] = studentsOf(
        '﻿Imie_nazwisko;Data;Rodzaj_egzaminu;Listening_wynik\r\nOla Lis;2026-06-10;STARTERS;"53,8"\r\n'
      );

      expect(student.report.listeningA1Array).toEqual([
        { date: JUNE_10, score: 53.8, result: 'Jeszcze warto trochę popracować.' },
      ]);
    });

    it('leaves an empty comment out', () => {
      const [student] = studentsOf('Imie_nazwisko,Listening_wynik,Komentarz\nOla Lis,,');

      expect(student.report.comments).toEqual([]);
    });
  });

  describe('rejection', () => {
    it('refuses an empty file', () => {
      expect(errorOf('')).toBe(CSV_ERROR_KEYS.empty);
      expect(errorOf('\n\n')).toBe(CSV_ERROR_KEYS.empty);
    });

    it('refuses a file without the name column', () => {
      expect(errorOf('Name,Listening_wynik\nOla,70')).toBe(CSV_ERROR_KEYS.noName);
    });

    it('refuses a file without a score column: not an export of the spreadsheet', () => {
      expect(errorOf('Imie_nazwisko,Data\nOla Lis,2026-06-10')).toBe(CSV_ERROR_KEYS.noScores);
    });

    it('refuses a header alone, or rows without a name', () => {
      expect(errorOf('Imie_nazwisko,Listening_wynik\n')).toBe(CSV_ERROR_KEYS.noStudents);
      expect(errorOf('Imie_nazwisko,Listening_wynik\n,70\n ,80')).toBe(CSV_ERROR_KEYS.noStudents);
    });
  });
});
