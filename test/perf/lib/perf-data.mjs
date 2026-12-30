/**
 * The fictional data of one performance run. Pure functions, no network.
 *
 * Every name starts with `PERF-<run id> `, the space included, and that prefix is the only thing
 * clean-up goes by. Records the measurement saves through the app must use `namePrefix` too.
 *
 * The option values repeat the app's own lists, because the app's TypeScript cannot be imported
 * here; `perf-tools.test.mjs` fails when one of them is no longer in the source.
 */
export const PERF_MARK = 'PERF-';

export const STUDENT_COUNT = 100;
export const TEMPLATES_PER_KIND = 25;

export const STUDENTS = 'students';
export const TEMPLATES = 'reportTemplates';

/** App option values, by the source file that lists them. */
export const APP_OPTIONS = {
  classes: [
    'Klasa 2 szkoły podstawowej',
    'Klasa 3 szkoły podstawowej',
    'Klasa 4 szkoły podstawowej',
    'Klasa 5 szkoły podstawowej',
    'Klasa 6 szkoły podstawowej',
    'Klasa 7 szkoły podstawowej',
    'Klasa 8 szkoły podstawowej',
    'Klasa 1 szkoły średniej',
    'Klasa 2 szkoły średniej',
    'Osoba dorosła',
  ],
  teachers: ['Regina Raczyńska', 'Adam Sikorski', 'Karolina Kozielska', 'Igor Polakowski'],
  books: [
    'Kid’s Box 3, wydawnictwo Cambridge',
    'Team Together 5, wydawnictwo Pearson',
    'Power Up 4, wydawnictwo Cambridge',
    'Prepare, level 5, wydawnictwo Cambridge',
  ],
  courses: [
    'English Pearls 3 / Pre-A1.2',
    'English Amethysts 5 / A1.2',
    'English Emeralds 6 / A2.1',
    'English Rubies / B1.1',
    'English Saphires / B2.1',
  ],
  exams: [
    'Cambridge STARTERS',
    'Cambridge MOVERS',
    'Cambridge FLYERS',
    'Cambridge A2 Key for Schools',
    'Cambridge B1 Preliminary for Schools',
    'Cambridge B2 First for Schools',
    'Cambridge C1 Advanced',
  ],
  examResults: [
    'Brawo! Możesz śmiało zdawać!',
    'Kciuk w górę! Powinno Ci dobrze pójść!',
    'Jesteś na dobrej drodze!',
    'Już niewiele Ci brakuje!',
    'Jeszcze warto trochę popracować.',
  ],
  ages: ['4 lata', '5 lat', '6 lat', 'Klasa 1 SP'],
};

const FEMALE_NAMES = ['Anna', 'Zofia', 'Maja', 'Hanna', 'Lena', 'Julia', 'Alicja', 'Oliwia', 'Pola', 'Iga'];
const MALE_NAMES = ['Jan', 'Antoni', 'Filip', 'Leon', 'Adam', 'Tymon', 'Igor', 'Oskar', 'Borys', 'Kacper'];
const SURNAMES = [
  ['Testowska', 'Testowski'],
  ['Próbna', 'Próbny'],
  ['Pomiarowska', 'Pomiarowski'],
  ['Szybka', 'Szybki'],
  ['Wolna', 'Wolny'],
  ['Zegarowska', 'Zegarowski'],
  ['Sekundowa', 'Sekundowy'],
  ['Liczbowska', 'Liczbowski'],
  ['Próbkowska', 'Próbkowski'],
  ['Ćwiczebna', 'Ćwiczebny'],
];

const TEMPLATE_LABELS = {
  semester: 'Raport semestralny',
  year: 'Raport roczny',
  teddyEddie: 'Teddy Eddie',
  cambridge: 'Egzamin Cambridge',
};

const pick = (list, index) => list[index % list.length];

/** Lower case only: a semester template's document id is its lowercased name. */
export const newRunId = (now = Date.now()) => now.toString(36);

export function namePrefix(runId) {
  if (!/^[a-z0-9]+$/.test(runId ?? '')) {
    throw new Error(`"${runId}" is not a run id.`);
  }

  return `${PERF_MARK}${runId} `;
}

/** 100 distinct people: ten rounds of names against shifted surnames. */
function person(index) {
  const female = index % 2 === 0;
  const names = female ? FEMALE_NAMES : MALE_NAMES;
  const position = Math.floor(index / 2);
  const surname = pick(SURNAMES, position + Math.floor(position / names.length));

  return { firstName: pick(names, position), surname: surname[female ? 0 : 1], sex: female ? 'female' : 'male' };
}

/** `StudentDocument` in `src/app/model/student.interface.ts`. */
export function buildStudents(runId, now = new Date()) {
  return Array.from({ length: STUDENT_COUNT }, (_, index) => {
    const { firstName, surname, sex } = person(index);

    return {
      schemaVersion: 1,
      identity: {
        studentName: `${namePrefix(runId)}${firstName} ${surname}`,
        name: firstName,
        sex,
        class: pick(APP_OPTIONS.classes, index),
      },
      createdAt: now,
      updatedAt: now,
    };
  });
}

/** `TemplatesService.nameKey` and `templateId`. A different id would make an edit in the app write a second copy. */
export const nameKey = (name) => name.trim().replace(/\s+/g, ' ').toLowerCase();
export const templateId = (kind, name) => (kind === 'semester' ? nameKey(name) : `${kind}|${nameKey(name)}`);

/** Book from the app's list ('1') and an own title ('2') in turn, as the form's cards store them. */
function bookFields(index) {
  const fromList = index % 2 === 0;

  return {
    ownEducationMaterial: fromList ? '1' : '2',
    studentBookTitle: fromList ? pick(APP_OPTIONS.books, index / 2) : null,
    ownTitleStudentBook: fromList ? null : `Podręcznik testowy ${index + 1}, wydawnictwo Testowe`,
  };
}

function templateFields(kind, index) {
  const date = `2026-06-${`${(index % 28) + 1}`.padStart(2, '0')}`;

  if (kind === 'teddyEddie') {
    return { date, age: pick(APP_OPTIONS.ages, index) };
  }

  const course = {
    date,
    course: pick(APP_OPTIONS.courses, index),
    teachers: [pick(APP_OPTIONS.teachers, index)],
    signature: pick(APP_OPTIONS.teachers, index),
  };

  if (kind === 'cambridge') {
    return { ...course, typeOfExam: pick(APP_OPTIONS.exams, index) };
  }

  const material = {
    ...course,
    ...bookFields(index),
    realizedMaterial: `Unit 1-${(index % 8) + 2}: Present Simple, Past Simple, słownictwo z działów Travel i Food.`,
  };

  return kind === 'semester'
    ? { ...material, reportType: index % 2 === 0 ? 'SEMESTER' : 'TRIMESTER', isExamRecommendation: true }
    : { ...material, allMaterialCompleted: false, halfMaterialCompleted: false };
}

/** `ReportTemplateDocument` in `src/app/model/report-template.interface.ts`, with the id the app would give it. */
export function buildTemplates(runId, now = new Date()) {
  return Object.entries(TEMPLATE_LABELS).flatMap(([kind, label]) =>
    Array.from({ length: TEMPLATES_PER_KIND }, (_, index) => {
      const name = `${namePrefix(runId)}${label} ${`${index + 1}`.padStart(2, '0')}`;

      return {
        id: templateId(kind, name),
        data: {
          schemaVersion: 1,
          kind,
          name,
          nameKey: nameKey(name),
          createdAt: now,
          fields: templateFields(kind, index),
        },
      };
    })
  );
}

const CSV_PARTS = ['Listening', 'Reading', 'Writing', 'Speaking'];

/** A Cambridge group file in the columns `read-cambridge-csv.ts` reads, with every cell filled. */
export function buildGroupCsv(runId, studentCount) {
  if (studentCount > STUDENT_COUNT) {
    throw new Error(`A group has at most ${STUDENT_COUNT} distinct students.`);
  }

  const header = [
    ...['Imie_nazwisko', 'Data', 'Klasa', 'Lektor', 'Kurs', 'Rodzaj_egzaminu'],
    ...CSV_PARTS.flatMap((part) => [`${part}_data`, `${part}_wynik`, `${part}_decyzja`]),
    ...['Komentarz', 'Rekomendacja', 'Rekomendowany_poziom', 'Podpis'],
  ];
  const rows = buildStudents(runId)
    .slice(0, studentCount)
    .map(({ identity }, index) => [
      identity.studentName,
      '2026-06-10',
      identity.class,
      APP_OPTIONS.teachers[0],
      'English Emeralds 6 / A2.1',
      'Cambridge A2 Key for Schools',
      ...CSV_PARTS.flatMap((_, part) => [
        '2026-06-10',
        `${50 + ((index * 7 + part * 11) % 50)}.0`,
        pick(APP_OPTIONS.examResults, index + part),
      ]),
      'Świetna praca, tak trzymaj!',
      'Rekomenduję wzięcie udziału w czerwcowej sesji egzaminacyjnej Cambridge w tym roku szkolnym.',
      'A2 Key for Schools',
      APP_OPTIONS.teachers[0],
    ]);

  return [header, ...rows].map((cells) => cells.map(csvCell).join(',')).join('\r\n');
}

const csvCell = (text) => (/[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

/** The name a stored document shows in the app, from its Firestore REST shape. */
export const storedName = (document) =>
  document.fields?.identity?.mapValue?.fields?.studentName?.stringValue ?? document.fields?.name?.stringValue ?? '';

export const isPerfDocument = (document) => storedName(document).startsWith(PERF_MARK);

/** The documents of exactly this run. Anything else, another run's included, is never returned. */
export function documentsOfRun(documents, runId) {
  const prefix = namePrefix(runId);

  return documents.filter((document) => storedName(document).startsWith(prefix));
}
