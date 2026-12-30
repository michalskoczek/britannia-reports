import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { test as base, expect, Page } from '@playwright/test';

import { environment } from '../../../src/environments/environment';

// `__dirname`, not `import.meta.url`: Playwright transpiles specs to CommonJS.
const REPO_ROOT = join(__dirname, '..', '..', '..');

/**
 * Written by `npm run e2e:auth:save` locally (see `test/e2e/auth-session.mjs`), or headlessly
 * by `test/e2e/ci-session.mjs` in CI. `E2E_SESSION_FILE` points both at another file, so a
 * dry run of the CI path cannot overwrite a session captured by hand.
 */
const SESSION_FILE =
  process.env['E2E_SESSION_FILE'] ?? join(REPO_ROOT, 'test', 'e2e', '.auth', 'firebase-session.json');

/**
 * Ports come from `firebase.json` rather than from constants here, so a port
 * change in one place cannot leave this suite talking to nothing.
 */
const firebaseJson = JSON.parse(readFileSync(join(REPO_ROOT, 'firebase.json'), 'utf8'));
const FIRESTORE_ORIGIN = `http://localhost:${firebaseJson.emulators.firestore.port}`;
const AUTH_ORIGIN = `http://localhost:${firebaseJson.emulators.auth.port}`;
const DOCUMENTS = `${FIRESTORE_ORIGIN}/v1/projects/${environment.firebase.projectId}/databases/(default)/documents`;

/** One row of `firebaseLocalStorageDb` — the shape `auth-session.mjs` saves. */
interface SessionRow {
  fbase_key: string;
  value: { uid: string; email: string };
}

/**
 * A student the test is free to create, identified by a string that exists
 * nowhere else — in this run, in the developer's own roster, or in a parallel
 * one. The name is what the report prints and what the downloaded file is named
 * after, so a unique name is also how the test proves *its* data reached the
 * PDF rather than a leftover from a previous run.
 */
export interface TestStudent {
  studentName: string;
  name: string;
}

/**
 * Reads the saved emulator session, or explains how to make one.
 *
 * Sign-in is a Google popup and cannot be scripted, which is why this suite
 * borrows a session captured by hand once instead of authenticating per run.
 */
function readSession(): SessionRow[] {
  try {
    return JSON.parse(readFileSync(SESSION_FILE, 'utf8')) as SessionRow[];
  } catch {
    throw new Error(
      `No signed-in session at ${SESSION_FILE}.\n` +
        'Run `npx playwright-cli open http://localhost:4200`, sign in with an allowlisted ' +
        'account, then `npm run e2e:auth:save`.'
    );
  }
}

/** Fails with an instruction rather than a timeout when a process is missing. */
async function assertLocalStackIsUp(baseURL: string): Promise<void> {
  const probes: [string, string, string][] = [
    [baseURL, 'the dev server', 'npm start'],
    [`${AUTH_ORIGIN}/`, 'the Auth emulator', 'npm run emulators'],
    [`${DOCUMENTS}/users`, 'the Firestore emulator', 'npm run emulators'],
  ];

  for (const [url, what, command] of probes) {
    try {
      await fetch(url, { headers: { Authorization: 'Bearer owner' } });
    } catch {
      throw new Error(`${what} is not answering at ${url} — start it with \`${command}\`.`);
    }
  }
}

/**
 * The roster as the emulator holds it, reached over the Firestore REST API as
 * `owner` — deliberately not through the UI.
 *
 * Cleanup that runs through the app can only clean up when the app works, which
 * is the one thing a failing test has just disproved. Going straight at the
 * store keeps teardown independent of whatever broke.
 */
class Roster {
  constructor(private readonly uid: string) {}

  private get collection(): string {
    return `${DOCUMENTS}/users/${this.uid}/students`;
  }

  /** Writes a student in the stored shape `StudentsService` produces (`src/app/model/student.interface.ts`). */
  public async seed(student: TestStudent): Promise<void> {
    const now = { timestampValue: new Date().toISOString() };
    const response = await fetch(this.collection, {
      method: 'POST',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          schemaVersion: { integerValue: '1' },
          identity: {
            mapValue: {
              fields: {
                studentName: { stringValue: student.studentName },
                name: { stringValue: student.name },
                sex: { stringValue: 'female' },
                class: { nullValue: null },
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Seeding student "${student.studentName}" failed: ${response.status} ${await response.text()}`);
    }
  }

  /** Every document whose identity carries exactly this name. */
  public async findByName(studentName: string): Promise<string[]> {
    const response = await fetch(this.collection, {
      headers: { Authorization: 'Bearer owner' },
    });

    if (response.status === 404) {
      return [];
    }

    const body = (await response.json()) as { documents?: { name: string; fields?: any }[] };

    return (body.documents ?? [])
      .filter((document) => document.fields?.identity?.mapValue?.fields?.studentName?.stringValue === studentName)
      .map((document) => document.name);
  }

  public async deleteByName(studentName: string): Promise<void> {
    for (const name of await this.findByName(studentName)) {
      await fetch(`${FIRESTORE_ORIGIN}/v1/${name}`, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer owner' },
      });
    }
  }
}

/**
 * The report kinds the seed can write. Only `semester` and `year` templates carry
 * `realizedMaterial`; for the other two the seed leaves it out of the document.
 */
export type SeedTemplateKind = 'semester' | 'year' | 'cambridge' | 'teddyEddie';

/**
 * A saved template the test is free to edit. The name carries a per-run stamp,
 * so "exactly one template with this name" can only be satisfied by this run's
 * document, and two runs cannot collide in one teacher's list. `kind` defaults
 * to the semester report.
 */
export interface TestTemplate {
  name: string;
  realizedMaterial: string;
  kind?: SeedTemplateKind;
}

/** One template as the emulator holds it, reduced to what the specs assert on. */
export interface StoredTestTemplate {
  path: string;
  /** `null` for a document written before templates had a kind, which is a semester template. */
  kind: string | null;
  realizedMaterial: string | null;
}

/** The `fields` map of a seeded template, in Firestore REST shape, per kind. */
function seedFields(kind: SeedTemplateKind, realizedMaterial: string): Record<string, unknown> {
  const date = { stringValue: '2026-01-30' };

  if (kind === 'teddyEddie') {
    return { date, age: { nullValue: null } };
  }

  if (kind === 'cambridge') {
    return {
      date,
      course: { nullValue: null },
      teachers: { nullValue: null },
      signature: { nullValue: null },
      typeOfExam: { nullValue: null },
    };
  }

  const shared = {
    date,
    teachers: { nullValue: null },
    ownEducationMaterial: { booleanValue: false },
    studentBookTitle: { nullValue: null },
    ownTitleStudentBook: { nullValue: null },
    course: { nullValue: null },
    realizedMaterial: { stringValue: realizedMaterial },
    signature: { nullValue: null },
  };

  return kind === 'semester'
    ? { ...shared, reportType: { stringValue: 'SEMESTER' }, isExamRecommendation: { booleanValue: false } }
    : { ...shared, allMaterialCompleted: { booleanValue: false }, halfMaterialCompleted: { booleanValue: false } };
}

/**
 * The teacher's templates as the emulator holds them, over the Firestore REST
 * API as `owner` — the same reasoning as `Roster`: seeding and cleanup must not
 * depend on the app the test is about to judge.
 */
class TemplateStore {
  constructor(private readonly uid: string) {}

  private get collection(): string {
    return `${DOCUMENTS}/users/${this.uid}/reportTemplates`;
  }

  /**
   * Writes a template in the stored shape `TemplatesService.save` produces
   * (`src/app/model/report-template.interface.ts`), at the id the app derives
   * from the kind and the name (`TemplatesService.templateId`): the normalized
   * name for a semester template, `<kind>|<normalized name>` for the others.
   */
  public async seed(template: TestTemplate): Promise<void> {
    const kind: SeedTemplateKind = template.kind ?? 'semester';
    const nameKey = template.name.trim().replace(/\s+/g, ' ').toLowerCase();
    const id = kind === 'semester' ? nameKey : `${kind}|${nameKey}`;
    const response = await fetch(`${this.collection}?documentId=${encodeURIComponent(id)}`, {
      method: 'POST',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          schemaVersion: { integerValue: '1' },
          kind: { stringValue: kind },
          name: { stringValue: template.name },
          nameKey: { stringValue: nameKey },
          createdAt: { timestampValue: new Date().toISOString() },
          fields: { mapValue: { fields: seedFields(kind, template.realizedMaterial) } },
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Seeding template "${template.name}" failed: ${response.status} ${await response.text()}`);
    }
  }

  /** Every document whose `name` is exactly this one, whatever id it sits at. */
  public async findByName(name: string): Promise<StoredTestTemplate[]> {
    const response = await fetch(this.collection, { headers: { Authorization: 'Bearer owner' } });

    if (response.status === 404) {
      return [];
    }

    const body = (await response.json()) as { documents?: { name: string; fields?: any }[] };

    return (body.documents ?? [])
      .filter((document) => document.fields?.name?.stringValue === name)
      .map((document) => ({
        path: document.name,
        kind: document.fields?.kind?.stringValue ?? null,
        realizedMaterial: document.fields?.fields?.mapValue?.fields?.realizedMaterial?.stringValue ?? null,
      }));
  }

  public async deleteByName(name: string): Promise<void> {
    for (const { path } of await this.findByName(name)) {
      // The id is encoded: a non-semester id holds `|`, which the URL keeps raw
      // and which makes the emulator leave the request hanging.
      const slash = path.lastIndexOf('/');
      const url = `${FIRESTORE_ORIGIN}/v1/${path.slice(0, slash)}/${encodeURIComponent(path.slice(slash + 1))}`;

      await fetch(url, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer owner' },
      });
    }
  }
}

/**
 * Puts the saved session into IndexedDB and reloads.
 *
 * The Firebase Web SDK keeps its session in IndexedDB, which Playwright's
 * `storageState` does not carry — so this is a page-level seed rather than a
 * context option. It runs after a first navigation because IndexedDB is
 * per-origin: there is no origin to write into until the page has loaded one.
 */
async function signIn(page: Page): Promise<void> {
  await page.goto('/');

  await page.evaluate(async (rows: SessionRow[]) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('firebaseLocalStorageDb');
      request.onupgradeneeded = () =>
        request.result.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('firebaseLocalStorage', 'readwrite');
      const store = transaction.objectStore('firebaseLocalStorage');
      rows.forEach((row) => store.put(row));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }, readSession());

  await page.goto('/');
}

export const test = base.extend<{
  localStack: void;
  signedIn: Page;
  roster: Roster;
  student: TestStudent;
  templateStore: TemplateStore;
  template: TestTemplate;
  newTemplateName: string;
  uncaughtErrors: string[];
}>({
  /** Auto: every test in this suite needs both processes, none of them starts one. */
  localStack: [
    async ({ baseURL }, use) => {
      await assertLocalStackIsUp(baseURL ?? 'http://localhost:4200');
      await use();
    },
    { auto: true },
  ],

  // Playwright reads the destructuring pattern to work out a fixture's
  // dependencies; `{}` is how it is told there are none.
  // eslint-disable-next-line no-empty-pattern
  roster: async ({}, use) => {
    await use(new Roster(readSession()[0].value.uid));
  },

  /**
   * A unique student, deleted from the store when the test ends — passing,
   * failing, or timing out.
   *
   * Teardown deletes by name rather than by the id the UI produced, so a run
   * that died between "the document was written" and "the test learned its id"
   * still cleans up after itself.
   */
  student: async ({ roster }, use, testInfo) => {
    const stamp = `${Date.now().toString(36)}-${testInfo.workerIndex}`;
    const student: TestStudent = { studentName: `E2E Kowalska ${stamp}`, name: 'Zosia' };

    await use(student);

    await roster.deleteByName(student.studentName);
    expect(await roster.findByName(student.studentName), 'teardown left a test student behind in the roster').toEqual(
      []
    );
  },

  // eslint-disable-next-line no-empty-pattern
  templateStore: async ({}, use) => {
    await use(new TemplateStore(readSession()[0].value.uid));
  },

  /**
   * A unique template, seeded before the test and deleted when it ends —
   * passing, failing or timing out. Teardown deletes by name, not by id, so a
   * test that renamed nothing but left a copy behind is cleaned up too.
   */
  template: async ({ templateStore }, use, testInfo) => {
    const stamp = `${Date.now().toString(36)}-${testInfo.workerIndex}`;
    const template: TestTemplate = {
      name: `E2E Szablon ${stamp}`,
      realizedMaterial: `Unit 1-4 ${stamp}`,
    };

    await templateStore.deleteByName(template.name);
    await templateStore.seed(template);

    await use(template);

    await templateStore.deleteByName(template.name);
    expect(await templateStore.findByName(template.name), 'teardown left a test template behind').toEqual([]);
  },

  /**
   * A unique name for a template the test saves through the app itself. Nothing
   * is seeded; every document carrying the name, of any kind, is deleted when the
   * test ends, so a run that failed after the save still cleans up.
   */
  newTemplateName: async ({ templateStore }, use, testInfo) => {
    const name = `E2E Nowy szablon ${Date.now().toString(36)}-${testInfo.workerIndex}`;

    await use(name);

    await templateStore.deleteByName(name);
    expect(await templateStore.findByName(name), 'teardown left a test template behind').toEqual([]);
  },

  /** Uncaught exceptions seen by the browser, collected for the test to assert on. */
  uncaughtErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error: Error) => errors.push(error.message));
    await use(errors);
  },

  signedIn: async ({ page }, use) => {
    await signIn(page);
    await use(page);
  },
});

export { expect };
