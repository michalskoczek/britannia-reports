import {
  WARNING_KEYS,
  matchClass,
  matchCourse,
  matchDecision,
  matchExamType,
  matchRecommendation,
  matchRecommendedExam,
  matchSignature,
  matchTeacher,
  readDate,
  readScore,
} from './match-options';

describe('CSV option matching', () => {
  describe('readDate', () => {
    it('builds a local date at midnight', () => {
      const date: Date | null = readDate('2026-06-10').value;

      expect(date).toEqual(new Date(2026, 5, 10));
      expect(date?.toLocaleDateString('pl-PL')).toBe('10.06.2026');
    });

    it('warns on a date that is not YYYY-MM-DD or does not exist', () => {
      expect(readDate('10.06.2026')).toEqual({
        value: null,
        warning: { field: WARNING_KEYS.date, original: '10.06.2026' },
      });
      expect(readDate('2026-02-30').warning?.original).toBe('2026-02-30');
    });

    it('leaves an empty date empty without a warning', () => {
      expect(readDate('  ')).toEqual({ value: null });
    });
  });

  describe('matchClass', () => {
    it('matches the full class name or its label, ignoring case and spaces', () => {
      expect(matchClass(' klasa 3 szkoły podstawowej ').value).toBe('Klasa 3 szkoły podstawowej');
      expect(matchClass('grade3SecondarySchool').value).toBe('Klasa 3 szkoły średniej');
    });

    it('never guesses a bare grade: 3b fits a primary and a secondary class', () => {
      expect(matchClass('3b')).toEqual({ value: null, warning: { field: WARNING_KEYS.class, original: '3b' } });
      expect(matchClass('4').warning?.original).toBe('4');
    });
  });

  describe('matchCourse', () => {
    it('matches the code after the last slash, compared whole', () => {
      expect(matchCourse('A1.1').value).toBe('English Amethysts 4 / A1.1');
      expect(matchCourse('Pre-A1.1').value).toBe('English Pearls 2 / Pre-A1.1');
      expect(matchCourse('b2.1').value).toBe('English Saphires / B2.1');
    });

    it('matches the full course name', () => {
      expect(matchCourse('English Emeralds 7 / A2.2').value).toBe('English Emeralds 7 / A2.2');
    });

    it('warns on an unknown course', () => {
      expect(matchCourse('A1').warning).toEqual({ field: WARNING_KEYS.course, original: 'A1' });
    });
  });

  describe('teachers and signature', () => {
    it('wraps the teacher in an array for the multi-select', () => {
      expect(matchTeacher('regina raczyńska').value).toEqual(['Regina Raczyńska']);
    });

    it('warns on a teacher or a signature outside the list', () => {
      expect(matchTeacher('Jan Kowalski').warning).toEqual({ field: WARNING_KEYS.teacher, original: 'Jan Kowalski' });
      expect(matchSignature('Jan Kowalski').warning?.field).toBe(WARNING_KEYS.signature);
    });

    it('matches a signature to a teacher', () => {
      expect(matchSignature('Adam Sikorski').value).toBe('Adam Sikorski');
    });
  });

  describe('matchExamType', () => {
    it('adds the Cambridge prefix', () => {
      expect(matchExamType('STARTERS').value).toBe('Cambridge STARTERS');
      expect(matchExamType('A2 Key for Schools').value).toBe('Cambridge A2 Key for Schools');
      expect(matchExamType('Cambridge C1 Advanced').value).toBe('Cambridge C1 Advanced');
    });

    it('warns on an unknown exam', () => {
      expect(matchExamType('IELTS').warning).toEqual({ field: WARNING_KEYS.typeOfExam, original: 'IELTS' });
    });
  });

  describe('matchRecommendation', () => {
    it('maps each sentence to its radio', () => {
      expect(
        matchRecommendation('Rekomendacje egzaminacyjne zostaną przekazane po kolejnym próbnym teście Cambridge.').value
      ).toBe('1');
      expect(
        matchRecommendation(
          'Nie rekomenduję wzięcia udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.'
        ).value
      ).toBe('2');
      expect(
        matchRecommendation('Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.')
          .value
      ).toBe('3');
    });

    it('warns on another sentence', () => {
      expect(matchRecommendation('Tak').warning?.field).toBe(WARNING_KEYS.recommendation);
    });
  });

  describe('matchRecommendedExam', () => {
    it('ignores the prefix, the bracketed abbreviation and the final dot', () => {
      expect(matchRecommendedExam('STARTERS').value).toBe('Cambridge STARTERS.');
      expect(matchRecommendedExam('A2 Key for Schools').value).toBe('Cambridge A2 Key for Schools (KET).');
      expect(matchRecommendedExam('Cambridge B2 First for Schools (FCE).').value).toBe(
        'Cambridge B2 First for Schools (FCE).'
      );
    });

    it('warns on an unknown exam', () => {
      expect(matchRecommendedExam('B3').warning?.field).toBe(WARNING_KEYS.recommendedExam);
    });
  });

  describe('readScore', () => {
    it('reads a number with a dot or a comma', () => {
      expect(readScore('53.8').value).toBe(53.8);
      expect(readScore('53,8').value).toBe(53.8);
      expect(readScore('100.0').value).toBe(100);
    });

    it('reads 0 as a score, and an empty cell as no score', () => {
      expect(readScore('0')).toEqual({ value: 0 });
      expect(readScore('')).toEqual({ value: null });
    });

    it('warns on a score outside 0–100 or not a number', () => {
      expect(readScore('101').warning).toEqual({ field: WARNING_KEYS.score, original: '101' });
      expect(readScore('-5').value).toBeNull();
      expect(readScore('abc').warning?.original).toBe('abc');
    });
  });

  describe('matchDecision', () => {
    it('keeps the file decision over the thresholds', () => {
      expect(matchDecision('Brawo! Możesz śmiało zdawać!', 50).value).toBe('Brawo! Możesz śmiało zdawać!');
    });

    it('proposes a decision from the thresholds when the file has a score and no decision', () => {
      expect(matchDecision('', 72).value).toBe('Jesteś na dobrej drodze!');
      expect(matchDecision('', 0).value).toBe('Jeszcze warto trochę popracować.');
    });

    it('leaves an unmarked part without a decision', () => {
      expect(matchDecision('', null)).toEqual({ value: null });
    });

    it('warns on a decision that is none of the five, and proposes nothing in its place', () => {
      expect(matchDecision('Poziom osiągnięty', 95)).toEqual({
        value: null,
        warning: { field: WARNING_KEYS.decision, original: 'Poziom osiągnięty' },
      });
    });
  });
});
