/** Tests of the performance scripts' pure parts. Run with `npm run perf:test`; no emulator needed. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { toFirestoreFields } from './lib/firestore-rest.mjs';
import {
  APP_OPTIONS,
  buildGroupCsv,
  buildStudents,
  buildTemplates,
  documentsOfRun,
  isPerfDocument,
  namePrefix,
  newRunId,
  templateId,
} from './lib/perf-data.mjs';
import { isMet, median, toMarkdown } from './lib/results.ts';
import { assertSafeTarget, resolveTarget } from './lib/targets.mjs';

const RUN = 'abc123';
const source = (path) => readFileSync(new URL(`../../src/app/${path}`, import.meta.url), 'utf8');
const stored = (data) => ({ fields: toFirestoreFields(data) });
const student = (studentName) => stored({ identity: { studentName } });
const template = (name) => stored({ name });

describe('target guard', () => {
  it('knows the emulators and staging', () => {
    assert.equal(new URL(resolveTarget('emulator').firestoreOrigin).hostname, 'localhost');
    assert.equal(resolveTarget('staging').projectId, 'britannia-reports-staging');
  });

  for (const name of ['production', 'britannia-reports', 'default', 'constructor', '', undefined]) {
    it(`refuses "${name}"`, () => assert.throws(() => resolveTarget(name), /Unknown target/));
  }

  it('refuses the project id of the emulators on any host but localhost', () => {
    const emulator = resolveTarget('emulator');

    assert.throws(() => assertSafeTarget({ ...emulator, firestoreOrigin: 'https://firestore.googleapis.com' }));
    assert.throws(() => assertSafeTarget({ ...emulator, authOrigin: 'https://identitytoolkit.googleapis.com' }));
    assert.throws(() => assertSafeTarget({ ...emulator, firestoreOrigin: 'http://localhost.example.com:8080' }));
  });
});

describe('clean-up filter', () => {
  it('returns the documents of the run, students and templates', () => {
    const own = [student(`PERF-${RUN} Anna Testowska`), template(`PERF-${RUN} Raport roczny 01`)];

    assert.deepEqual(documentsOfRun(own, RUN), own);
  });

  it('keeps everything without the exact prefix', () => {
    const others = [
      student('Anna Kowalska'),
      student('PERF-other1 Anna Testowska'),
      student(`PERF-${RUN}4 Anna Testowska`),
      student(`PERF-${RUN}`),
      student(`perf-${RUN} Anna Testowska`),
      student(`Kopia PERF-${RUN} Anna Testowska`),
      template('Raport roczny 01'),
      template('PERF-other1 Raport roczny 01'),
      { fields: {} },
      {},
    ];

    assert.deepEqual(documentsOfRun(others, RUN), []);
  });

  it('refuses a missing or malformed run id instead of matching more', () => {
    for (const runId of ['', undefined, null, ' ', 'ABC', 'a b']) {
      assert.throws(() => documentsOfRun([], runId), /not a run id/);
    }
  });

  it('sees a document of any run as PERF- data', () => {
    assert.equal(isPerfDocument(student('PERF-other1 Anna Testowska')), true);
    assert.equal(isPerfDocument(student('Anna Kowalska')), false);
  });
});

describe('seed data', () => {
  const students = buildStudents(newRunId());
  const templates = buildTemplates(newRunId());

  it('has 100 distinct students of both sexes in varied classes', () => {
    assert.equal(new Set(students.map(({ identity }) => identity.studentName)).size, 100);
    assert.equal(students.filter(({ identity }) => identity.sex === 'female').length, 50);
    assert.equal(new Set(students.map(({ identity }) => identity.class)).size, APP_OPTIONS.classes.length);
  });

  it('has 25 templates of each kind under distinct ids', () => {
    assert.equal(new Set(templates.map(({ id }) => id)).size, 100);
    for (const kind of ['semester', 'year', 'teddyEddie', 'cambridge']) {
      assert.equal(templates.filter(({ data }) => data.kind === kind).length, 25);
    }
  });

  it('gives a template the id the app derives from its kind and name', () => {
    assert.equal(templateId('semester', '  PERF-a1  Raport   SEMESTRALNY '), 'perf-a1 raport semestralny');
    assert.equal(templateId('teddyEddie', 'PERF-a1 Teddy Eddie 01'), 'teddyEddie|perf-a1 teddy eddie 01');
    for (const { id, data } of templates) {
      assert.equal(id, templateId(data.kind, data.name));
      assert.equal(data.nameKey, id.split('|').pop());
    }
  });

  it('keeps names within the limits the app enforces', () => {
    const limit = (path, constant) => Number(new RegExp(`${constant} = (\\d+)`).exec(source(path))[1]);
    const studentLimit = limit('students/students.service.ts', 'STUDENT_NAME_MAX_LENGTH');
    const templateLimit = limit('templates/templates.service.ts', 'TEMPLATE_NAME_MAX_LENGTH');

    assert.deepEqual([studentLimit, templateLimit], [80, 60]);
    assert.ok(students.every(({ identity }) => identity.studentName.length <= studentLimit));
    assert.ok(templates.every(({ data }) => data.name.length <= templateLimit && !/[/|]/.test(data.name)));
  });

  it('writes the fields the app stores, for students and for every template kind', () => {
    const domain = source('templates/template-domain.ts');
    const constants = {
      semester: 'TEMPLATE_DOMAIN',
      year: 'YEAR_TEMPLATE_DOMAIN',
      teddyEddie: 'TEDDY_EDDIE_TEMPLATE_DOMAIN',
      cambridge: 'CAMBRIDGE_TEMPLATE_DOMAIN',
    };

    assert.deepEqual(Object.keys(students[0].identity), ['studentName', 'name', 'sex', 'class']);
    for (const { data } of templates) {
      const list = new RegExp(`const ${constants[data.kind]} = \\[([^\\]]+)\\]`).exec(domain)[1];
      const fields = [...list.matchAll(/'(\w+)'/g)].map(([, field]) => field);

      assert.deepEqual(Object.keys(data.fields).sort(), fields.sort());
    }
  });

  it('uses only values the app offers', () => {
    const sources = {
      classes: 'shared/select-values.ts',
      teachers: 'shared/select-values.ts',
      books: 'shared/select-values.ts',
      courses: 'shared/select-values.ts',
      exams: 'shared/exams.ts',
      examResults: 'shared/exams.ts',
      ages: 'shared/development-path.ts',
    };

    assert.deepEqual(Object.keys(sources), Object.keys(APP_OPTIONS));
    for (const [list, path] of Object.entries(sources)) {
      const text = source(path);
      APP_OPTIONS[list].forEach((value) =>
        assert.ok(text.includes(`'${value}'`) || text.includes(`"${value}"`), value)
      );
    }
  });
});

describe('group CSV', () => {
  for (const count of [30, 100]) {
    it(`has a header and ${count} rows of the same width`, () => {
      const lines = buildGroupCsv(RUN, count).split('\r\n');
      // Only the comment cell holds a comma, and it is quoted.
      const widths = lines.map((line) => line.replace(/"[^"]*"/g, '').split(',').length);

      assert.equal(lines.length, count + 1);
      assert.deepEqual(new Set(widths), new Set([22]));
      assert.ok(lines.slice(1).every((line) => line.startsWith(namePrefix(RUN))));
    });
  }

  it('uses the columns the app reads', () => {
    const reader = source('helper/cambridge/csv/read-cambridge-csv.ts');
    const header = buildGroupCsv(RUN, 1).split('\r\n')[0].split(',');

    header
      .filter((column) => !/_(data|wynik|decyzja)$/.test(column))
      .forEach((column) => assert.ok(reader.includes(`'${column}'`), column));
  });
});

describe('verdicts', () => {
  const measurement = (runs, limit) => ({ target: 'T1', what: 'Roster', runs, limit });

  it('takes the middle run, or the mean of the two in the middle', () => {
    assert.equal(median([900, 100, 300]), 300);
    assert.equal(median([400, 100, 300, 200]), 250);
  });

  it('judges a time by its median: under the limit, not at it', () => {
    const limit = { ms: 1000, judge: 'median' };

    assert.equal(isMet(measurement([5000, 900, 800], limit)), true);
    assert.equal(isMet(measurement([1000, 1000, 1000], limit)), false);
  });

  it('judges a delay or a block by its slowest run: up to the limit', () => {
    const limit = { ms: 200, judge: 'slowest' };

    assert.equal(isMet(measurement([16, 16, 200], limit)), true);
    assert.equal(isMet(measurement([16, 16, 208], limit)), false);
  });

  it('gives no verdict without a limit, and refuses a measurement without runs', () => {
    assert.equal(isMet(measurement([5000])), null);
    assert.throws(() => isMet(measurement([], { ms: 200, judge: 'slowest' })), /without runs/);
  });

  it('writes a missed target into the table', () => {
    const table = toMarkdown({ target: 'emulator' }, [
      { profile: 'phone', measurements: [measurement([3000.4, 2500, 2600], { ms: 2000, judge: 'median' })] },
    ]);

    assert.ok(table.includes('| T1 | Roster | 2600 | 3000 | median under 2000 | NOT MET | 3000, 2500, 2600 |'), table);
    assert.ok(!table.includes('INCOMPLETE'), table);
  });

  it('says in the table which scenarios were not measured', () => {
    const table = toMarkdown({ status: 'failed' }, [], ['phone, T5: the PDF of one student (failed)']);

    assert.ok(table.includes('- status: failed'), table);
    assert.ok(table.includes('**INCOMPLETE. Not measured:**\n\n- phone, T5: the PDF of one student (failed)'), table);
  });
});
