/**
 * Firestore security-rules tests for `users/{uid}/reportTemplates/{templateId}`.
 *
 * Run with `npm run test:rules`, which starts the Firestore emulator through
 * `firebase emulators:exec`, runs this file with Node's built-in test runner, and
 * shuts the emulator down. A JDK must be on the machine.
 *
 * Deliberately outside `src/` and written as `.mjs`: Karma (`tsconfig.spec.json`
 * includes only `src/**\/*.spec.ts`), the TypeScript spec project, and ESLint
 * (`src/**\/*.ts`) all ignore it. `src/CLAUDE.md` pins the browser test runner to
 * Karma + Jasmine, and `@firebase/rules-unit-testing` is Node-only — keeping the
 * two apart is what lets both exist without a migration.
 *
 * This file is the reason the S-02 per-teacher rule is a checked fact rather than
 * a claim. `context/foundation/infrastructure.md` records the failure being
 * modelled: an over-permissive rule leaks silently and for a long time.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, before, describe, it } from 'node:test';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'britannia-reports';

const TEACHER_A = 'uid-teacher-a';
const TEACHER_B = 'uid-teacher-b';

/** Whoever holds a Google account but was never seeded into `allowedUsers`. */
const OUTSIDER = 'uid-outsider';

const EMAIL_A = 'teacher.a@britannia.example';
const EMAIL_B = 'teacher.b@britannia.example';
const EMAIL_OUTSIDER = 'random.person@gmail.example';

const TEMPLATE_ID = 'klasa 5 semestr';

/** A second template of A's, the target a rename must not overwrite. */
const OTHER_TEMPLATE_ID = 'klasa 6 semestr';

/** The free key a legitimate rename moves to. */
const RENAMED_ID = 'klasa 5 semestr nowa';

/**
 * A fixed `createdAt`, standing in for the `serverTimestamp()` the app writes on
 * create. The update rule compares it, so every seeded document carries one.
 */
const CREATED_AT = Timestamp.fromDate(new Date('2026-09-01T08:00:00Z'));
const OTHER_CREATED_AT = Timestamp.fromDate(new Date('2026-10-01T08:00:00Z'));

/** Shape the app actually writes — see `src/app/model/report-template.interface.ts`. */
const TEMPLATE_DOCUMENT = {
  schemaVersion: 1,
  name: 'Klasa 5 semestr',
  nameKey: 'klasa 5 semestr',
  fields: {
    reportType: 'semester',
    date: '2026-06-12',
    teachers: ['Regina Raczyńska'],
    ownEducationMaterial: '1',
    studentBookTitle: 'Prepare, level 3, wydawnictwo Cambridge',
    ownTitleStudentBook: null,
    course: 'English Emeralds 6 / A2.1',
    realizedMaterial: 'Units 1-8',
    signature: 'BRITANNIA — Regina Raczyńska',
    isExamRecommendation: true,
  },
};

/** What is stored after a create: the draft plus the server's `createdAt`. */
const STORED_DOCUMENT = { ...TEMPLATE_DOCUMENT, createdAt: CREATED_AT };

let testEnv;

/** `users/{uid}/reportTemplates/{TEMPLATE_ID}` for a given caller's Firestore. */
const templateRef = (firestore, uid, templateId = TEMPLATE_ID) =>
  doc(firestore, 'users', uid, 'reportTemplates', templateId);

/**
 * A signed-in caller carrying the token claims the rules actually read.
 *
 * `authenticatedContext(uid)` alone leaves `request.auth.token.email` undefined,
 * which every rule keyed on the allowlist would (correctly) deny. The app's real
 * tokens always carry both claims — Google issues them — so a test without them
 * would be testing a caller that cannot exist.
 */
const teacher = (uid, email, emailVerified = true) =>
  testEnv.authenticatedContext(uid, { email, email_verified: emailVerified }).firestore();

/** Writes A's template past the rules, so denial tests have something to be denied. */
const seedTemplateForA = () => seedTemplate(TEACHER_A);

/** Writes a stored template (with `createdAt`) under any uid, past the rules. */
const seedTemplate = (uid, templateId = TEMPLATE_ID, document = STORED_DOCUMENT) =>
  testEnv.withSecurityRulesDisabled((context) =>
    setDoc(templateRef(context.firestore(), uid, templateId), document),
  );

/** Reads a document past the rules, to check what a denied write left behind. */
const peek = async (uid, templateId) => {
  // `withSecurityRulesDisabled` resolves to void, so the data leaves through a closure.
  let data = null;
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const snapshot = await getDoc(templateRef(context.firestore(), uid, templateId));
    data = snapshot.exists() ? snapshot.data() : null;
  });
  return data;
};

/** The changes the editor sends: everything but `createdAt`, which `updateDoc` leaves alone. */
const EDITED_CHANGES = {
  name: 'Klasa 5 semestr',
  nameKey: 'klasa 5 semestr',
  fields: { ...TEMPLATE_DOCUMENT.fields, realizedMaterial: 'Units 1-10' },
};

/**
 * Puts an address on the allowlist, the way the runbook does through the Console.
 *
 * Document id is the lowercased address — `docs/teacher-allowlist-runbook.md` is
 * what keeps that true in production, and `isAllowlisted()` in `firestore.rules`
 * lowercases the token side to match.
 */
const seedAllowlist = (email) =>
  testEnv.withSecurityRulesDisabled((context) =>
    setDoc(doc(context.firestore(), 'allowedUsers', email.toLowerCase()), { role: 'teacher' }),
  );

/** The ordinary starting point: both teachers are on the allowlist. */
const seedBothTeachers = () => Promise.all([seedAllowlist(EMAIL_A), seedAllowlist(EMAIL_B)]);

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterEach(async () => {
  await testEnv.clearFirestore();
});

after(async () => {
  await testEnv.cleanup();
});

describe('reportTemplates — the owning teacher', () => {
  it('creates a template under their own uid', async () => {
    await seedAllowlist(EMAIL_A);

    await assertSucceeds(
      setDoc(templateRef(teacher(TEACHER_A, EMAIL_A), TEACHER_A), TEMPLATE_DOCUMENT),
    );
  });

  it('reads their own template', async () => {
    await seedAllowlist(EMAIL_A);
    await seedTemplateForA();

    await assertSucceeds(getDoc(templateRef(teacher(TEACHER_A, EMAIL_A), TEACHER_A)));
  });

  it('deletes their own template', async () => {
    await seedAllowlist(EMAIL_A);
    await seedTemplateForA();

    await assertSucceeds(deleteDoc(templateRef(teacher(TEACHER_A, EMAIL_A), TEACHER_A)));
  });

  it('is recognised whatever case the address is signed in with', async () => {
    // The allowlist document id is lowercase by runbook; the token is whatever
    // Google sends. `isAllowlisted()` lowercases the token side to bridge them.
    await seedAllowlist(EMAIL_A);

    await assertSucceeds(
      setDoc(templateRef(teacher(TEACHER_A, EMAIL_A.toUpperCase()), TEACHER_A), TEMPLATE_DOCUMENT),
    );
  });

  it('updates the fields and the name of their own template', async () => {
    await seedAllowlist(EMAIL_A);
    await seedTemplateForA();

    await assertSucceeds(
      updateDoc(templateRef(teacher(TEACHER_A, EMAIL_A), TEACHER_A), {
        ...EDITED_CHANGES,
        name: 'KLASA 5 semestr',
      }),
    );

    const stored = await peek(TEACHER_A, TEMPLATE_ID);
    assert.equal(stored.fields.realizedMaterial, 'Units 1-10');
    assert.equal(stored.name, 'KLASA 5 semestr');
    assert.ok(stored.createdAt.isEqual(CREATED_AT));
  });

  it('is denied an update of a missing template, but may read that it is missing', async () => {
    // `TemplatesService` tells "deleted in another window" from "no access" by this pair.
    await seedAllowlist(EMAIL_A);
    const template = templateRef(teacher(TEACHER_A, EMAIL_A), TEACHER_A);

    await assertFails(updateDoc(template, EDITED_CHANGES));

    const snapshot = await assertSucceeds(getDoc(template));
    assert.equal(snapshot.exists(), false);
  });

  it('cannot overwrite an existing template with a fresh save — duplicate names', async () => {
    await seedAllowlist(EMAIL_A);
    await seedTemplateForA();

    // `setDoc` over an existing document is an update in rules terms. The create
    // path writes a new server timestamp, so the `createdAt` guard denies it, and
    // that is what keeps "the normalized name is the document id" unique.
    await assertFails(
      setDoc(templateRef(teacher(TEACHER_A, EMAIL_A), TEACHER_A), {
        ...TEMPLATE_DOCUMENT,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('cannot change createdAt on their own template', async () => {
    await seedAllowlist(EMAIL_A);
    await seedTemplateForA();

    await assertFails(
      updateDoc(templateRef(teacher(TEACHER_A, EMAIL_A), TEACHER_A), {
        createdAt: OTHER_CREATED_AT,
      }),
    );
  });

  it('renames their own template in one batch: create the new id, delete the old', async () => {
    await seedAllowlist(EMAIL_A);
    await seedTemplateForA();

    const firestore = teacher(TEACHER_A, EMAIL_A);
    const batch = writeBatch(firestore);
    batch.set(templateRef(firestore, TEACHER_A, RENAMED_ID), {
      ...STORED_DOCUMENT,
      name: 'Klasa 5 semestr nowa',
      nameKey: RENAMED_ID,
    });
    batch.delete(templateRef(firestore, TEACHER_A, TEMPLATE_ID));

    await assertSucceeds(batch.commit());

    assert.equal(await peek(TEACHER_A, TEMPLATE_ID), null);
    const renamed = await peek(TEACHER_A, RENAMED_ID);
    assert.equal(renamed.name, 'Klasa 5 semestr nowa');
    assert.ok(renamed.createdAt.isEqual(CREATED_AT));
  });

  it('cannot rename onto the id of another template, and the old one survives', async () => {
    await seedAllowlist(EMAIL_A);
    await seedTemplateForA();
    await seedTemplate(TEACHER_A, OTHER_TEMPLATE_ID, {
      ...STORED_DOCUMENT,
      name: 'Klasa 6 semestr',
      nameKey: OTHER_TEMPLATE_ID,
      createdAt: OTHER_CREATED_AT,
    });

    const firestore = teacher(TEACHER_A, EMAIL_A);
    const batch = writeBatch(firestore);
    batch.set(templateRef(firestore, TEACHER_A, OTHER_TEMPLATE_ID), {
      ...STORED_DOCUMENT,
      name: 'Klasa 6 semestr',
      nameKey: OTHER_TEMPLATE_ID,
    });
    batch.delete(templateRef(firestore, TEACHER_A, TEMPLATE_ID));

    await assertFails(batch.commit());

    const original = await peek(TEACHER_A, TEMPLATE_ID);
    assert.equal(original.name, 'Klasa 5 semestr');
    const other = await peek(TEACHER_A, OTHER_TEMPLATE_ID);
    assert.ok(other.createdAt.isEqual(OTHER_CREATED_AT));
  });
});

/**
 * Since S-14 the year-end, Teddy Eddie and Cambridge templates live under
 * `<kind>|<nameKey>` (`TemplatesService.templateId`) and carry a top-level
 * `kind`. The rules read neither the id nor the shape, so these scenarios pin
 * that the same ownership and duplicate-name backstop hold for those ids.
 */
describe('reportTemplates — a template of another report kind (`<kind>|<nameKey>` id)', () => {
  const YEAR_ID = 'year|klasa 5 semestr';
  const YEAR_DOCUMENT = {
    schemaVersion: 1,
    kind: 'year',
    name: 'Klasa 5 semestr',
    nameKey: 'klasa 5 semestr',
    fields: {
      date: '2026-06-12',
      course: 'English Emeralds 6 / A2.1',
      teachers: ['Regina Raczyńska'],
      ownEducationMaterial: '1',
      studentBookTitle: 'Prepare, level 3, wydawnictwo Cambridge',
      ownTitleStudentBook: null,
      realizedMaterial: null,
      allMaterialCompleted: false,
      halfMaterialCompleted: true,
      signature: null,
    },
  };

  it('is created beside a semester template of the same name', async () => {
    await seedAllowlist(EMAIL_A);
    await seedTemplateForA();

    await assertSucceeds(
      setDoc(templateRef(teacher(TEACHER_A, EMAIL_A), TEACHER_A, YEAR_ID), {
        ...YEAR_DOCUMENT,
        createdAt: serverTimestamp(),
      }),
    );

    assert.equal((await peek(TEACHER_A, TEMPLATE_ID)).name, 'Klasa 5 semestr');
    assert.equal((await peek(TEACHER_A, YEAR_ID)).kind, 'year');
  });

  it('is updated in place while createdAt is unchanged', async () => {
    await seedAllowlist(EMAIL_A);
    await seedTemplate(TEACHER_A, YEAR_ID, { ...YEAR_DOCUMENT, createdAt: CREATED_AT });

    await assertSucceeds(
      updateDoc(templateRef(teacher(TEACHER_A, EMAIL_A), TEACHER_A, YEAR_ID), {
        fields: { ...YEAR_DOCUMENT.fields, signature: 'BRITANNIA — Regina Raczyńska' },
      }),
    );
  });

  it('cannot be overwritten by a fresh save under the same name and kind', async () => {
    await seedAllowlist(EMAIL_A);
    await seedTemplate(TEACHER_A, YEAR_ID, { ...YEAR_DOCUMENT, createdAt: CREATED_AT });

    await assertFails(
      setDoc(templateRef(teacher(TEACHER_A, EMAIL_A), TEACHER_A, YEAR_ID), {
        ...YEAR_DOCUMENT,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('cannot be read by another teacher', async () => {
    await seedBothTeachers();
    await seedTemplate(TEACHER_A, YEAR_ID, { ...YEAR_DOCUMENT, createdAt: CREATED_AT });

    await assertFails(getDoc(templateRef(teacher(TEACHER_B, EMAIL_B), TEACHER_A, YEAR_ID)));
  });
});

describe('reportTemplates — another teacher', () => {
  // B is deliberately allowlisted throughout: these assertions are about path
  // ownership, and they would be worthless if B were denied for being an
  // outsider instead.
  it('cannot read teacher A’s template', async () => {
    await seedBothTeachers();
    await seedTemplateForA();

    await assertFails(getDoc(templateRef(teacher(TEACHER_B, EMAIL_B), TEACHER_A)));
  });

  it('cannot create a document under teacher A’s uid', async () => {
    await seedBothTeachers();

    await assertFails(
      setDoc(templateRef(teacher(TEACHER_B, EMAIL_B), TEACHER_A), TEMPLATE_DOCUMENT),
    );
  });

  it('cannot delete teacher A’s template', async () => {
    await seedBothTeachers();
    await seedTemplateForA();

    await assertFails(deleteDoc(templateRef(teacher(TEACHER_B, EMAIL_B), TEACHER_A)));
  });

  it('cannot update teacher A’s template', async () => {
    await seedBothTeachers();
    await seedTemplateForA();

    await assertFails(
      updateDoc(templateRef(teacher(TEACHER_B, EMAIL_B), TEACHER_A), EDITED_CHANGES),
    );
  });
});

/**
 * The gap this suite exists to close, raised as F1 in the Phase 1 review and
 * fixed on 2026-07-31.
 *
 * Every caller here is a fully signed-in Google account operating on its OWN
 * subtree — the case `request.auth.uid == uid` happily allows. What denies them
 * is `isAllowlisted()`, and nothing else. If someone ever removes that call,
 * these four are the tests that fail.
 */
describe('reportTemplates — a signed-in account that is not on the allowlist', () => {
  it('cannot create a template under its own uid', async () => {
    await assertFails(
      setDoc(
        templateRef(teacher(OUTSIDER, EMAIL_OUTSIDER), OUTSIDER),
        TEMPLATE_DOCUMENT,
      ),
    );
  });

  it('cannot read a template under its own uid', async () => {
    await assertFails(getDoc(templateRef(teacher(OUTSIDER, EMAIL_OUTSIDER), OUTSIDER)));
  });

  it('cannot delete a template under its own uid', async () => {
    await seedTemplate(OUTSIDER);

    await assertFails(deleteDoc(templateRef(teacher(OUTSIDER, EMAIL_OUTSIDER), OUTSIDER)));
  });

  it('cannot update a template under its own uid', async () => {
    await seedTemplate(OUTSIDER);

    await assertFails(
      updateDoc(templateRef(teacher(OUTSIDER, EMAIL_OUTSIDER), OUTSIDER), EDITED_CHANGES),
    );
  });

  it('is denied even once the allowlist holds a DIFFERENT address', async () => {
    // Guards against an `exists()` that accidentally tests the collection rather
    // than the caller's own document.
    await seedAllowlist(EMAIL_A);

    await assertFails(
      setDoc(
        templateRef(teacher(OUTSIDER, EMAIL_OUTSIDER), OUTSIDER),
        TEMPLATE_DOCUMENT,
      ),
    );
  });
});

describe('reportTemplates — an allowlisted address with an unverified email', () => {
  it('is denied, matching the hardening on the allowlist rule itself', async () => {
    await seedAllowlist(EMAIL_A);

    await assertFails(
      setDoc(
        templateRef(teacher(TEACHER_A, EMAIL_A, false), TEACHER_A),
        TEMPLATE_DOCUMENT,
      ),
    );
  });

  it('is denied update of its own template', async () => {
    await seedAllowlist(EMAIL_A);
    await seedTemplateForA();

    await assertFails(
      updateDoc(templateRef(teacher(TEACHER_A, EMAIL_A, false), TEACHER_A), EDITED_CHANGES),
    );
  });
});

describe('reportTemplates — an unauthenticated caller', () => {
  it('cannot read a template', async () => {
    await seedBothTeachers();
    await seedTemplateForA();

    const firestore = testEnv.unauthenticatedContext().firestore();

    await assertFails(getDoc(templateRef(firestore, TEACHER_A)));
  });

  it('cannot create a template', async () => {
    await seedBothTeachers();

    const firestore = testEnv.unauthenticatedContext().firestore();

    await assertFails(setDoc(templateRef(firestore, TEACHER_A), TEMPLATE_DOCUMENT));
  });

  it('cannot delete a template', async () => {
    await seedBothTeachers();
    await seedTemplateForA();

    const firestore = testEnv.unauthenticatedContext().firestore();

    await assertFails(deleteDoc(templateRef(firestore, TEACHER_A)));
  });

  it('cannot update a template', async () => {
    await seedBothTeachers();
    await seedTemplateForA();

    const firestore = testEnv.unauthenticatedContext().firestore();

    await assertFails(updateDoc(templateRef(firestore, TEACHER_A), EDITED_CHANGES));
  });
});
