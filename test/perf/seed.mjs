/**
 * Writes one run of fictional data, 100 students and 100 templates, to one account.
 *
 *   PERF_ACCOUNT_EMAIL=<address> npm run perf:seed -- --target <emulator|staging> [--confirm]
 *
 * The account must have signed in to that environment once. On staging nothing is written without
 * `--confirm`. The address comes from the environment so that it never reaches the repo.
 */
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';

import { FirestoreRest } from './lib/firestore-rest.mjs';
import {
  buildStudents,
  buildTemplates,
  documentsOfRun,
  isPerfDocument,
  namePrefix,
  newRunId,
  STUDENTS,
  TEMPLATES,
} from './lib/perf-data.mjs';
import { hasRunState, stateFile, writeRunState } from './lib/run-state.mjs';
import { resolveTarget } from './lib/targets.mjs';

async function seed() {
  const { values } = parseArgs({ options: { target: { type: 'string' }, confirm: { type: 'boolean' } } });
  const target = resolveTarget(values.target);
  const email = process.env.PERF_ACCOUNT_EMAIL?.trim().toLowerCase();

  if (!email) {
    throw new Error('Set PERF_ACCOUNT_EMAIL to the address of the test account.');
  }
  if (hasRunState(target)) {
    throw new Error(`An earlier run is still on record in ${stateFile(target)}. Run perf:cleanup first.`);
  }

  const firestore = new FirestoreRest(target);
  const uid = await firestore.findUid(email);
  const studentsPath = `users/${uid}/${STUDENTS}`;
  const templatesPath = `users/${uid}/${TEMPLATES}`;
  const existing = { students: await firestore.list(studentsPath), templates: await firestore.list(templatesPath) };

  if ([...existing.students, ...existing.templates].some(isPerfDocument)) {
    throw new Error('This account already holds PERF- documents. Clean them up before seeding again.');
  }

  const runId = newRunId();
  const students = buildStudents(runId).map((data) => ({
    path: `${studentsPath}/${randomBytes(10).toString('hex')}`,
    data,
  }));
  const templates = buildTemplates(runId).map(({ id, data }) => ({ path: `${templatesPath}/${id}`, data }));

  console.log(`Target:   ${target.name} (${target.projectId})`);
  console.log(`Account:  ${email}`);
  console.log(`On it:    ${existing.students.length} students, ${existing.templates.length} templates`);
  console.log(`To write: ${students.length} students, ${templates.length} templates, named "${namePrefix(runId)}..."`);

  if (target.name === 'staging' && !values.confirm) {
    console.log('Nothing written. Repeat with --confirm to write.');
    return;
  }

  // Before the write: if the answer to the commit is lost, clean-up still knows the run.
  writeRunState(target, {
    runId,
    uid,
    before: { students: existing.students.length, templates: existing.templates.length },
  });
  await firestore.createAll([...students, ...templates]);

  const written = {
    students: documentsOfRun(await firestore.list(studentsPath), runId).length,
    templates: documentsOfRun(await firestore.list(templatesPath), runId).length,
  };

  if (written.students !== students.length || written.templates !== templates.length) {
    throw new Error(`Stored ${written.students} students and ${written.templates} templates. Run perf:cleanup.`);
  }

  console.log(`Written and read back. Run id: ${runId}`);
}

seed().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
