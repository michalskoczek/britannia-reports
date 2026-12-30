/**
 * Removes the documents of the seeded run, and nothing else.
 *
 *   npm run perf:cleanup -- --target <emulator|staging> [--confirm]
 *
 * The account and the run come from the file `perf:seed` wrote. Without `--confirm` it only lists
 * what it would delete. Afterwards it checks that nothing of the run is left and that the account
 * holds as many other documents as before the seed.
 */
import { parseArgs } from 'node:util';

import { FirestoreRest } from './lib/firestore-rest.mjs';
import { documentsOfRun, namePrefix, storedName, STUDENTS, TEMPLATES } from './lib/perf-data.mjs';
import { readRunState, removeRunState, stateFile } from './lib/run-state.mjs';
import { resolveTarget } from './lib/targets.mjs';

async function cleanup() {
  const { values } = parseArgs({ options: { target: { type: 'string' }, confirm: { type: 'boolean' } } });
  const target = resolveTarget(values.target);
  const { runId, uid, before } = readRunState(target);

  if (!/^\w+$/.test(uid ?? '')) {
    throw new Error(`${stateFile(target)} names no account.`);
  }

  const firestore = new FirestoreRest(target);
  const read = async () => {
    const students = await firestore.list(`users/${uid}/${STUDENTS}`);
    const templates = await firestore.list(`users/${uid}/${TEMPLATES}`);

    return {
      students,
      templates,
      ofRun: [...documentsOfRun(students, runId), ...documentsOfRun(templates, runId)],
    };
  };
  const { ofRun } = await read();

  console.log(`Target: ${target.name} (${target.projectId}), names starting with "${namePrefix(runId)}"`);
  ofRun.forEach((document) => console.log(`  ${storedName(document)}`));

  if (!values.confirm) {
    console.log(`${ofRun.length} documents listed, nothing deleted. Repeat with --confirm to delete them.`);
    return;
  }

  await firestore.deleteAll(ofRun.map((document) => document.name));

  const after = await read();
  const unchanged = after.students.length === before.students && after.templates.length === before.templates;

  if (after.ofRun.length > 0 || !unchanged) {
    throw new Error(
      `Check the account by hand. Left of the run: ${after.ofRun.length}. Other documents: ` +
        `${after.students.length} students and ${after.templates.length} templates, ` +
        `before the seed ${before.students} and ${before.templates}. Kept ${stateFile(target)}: run the ` +
        'clean-up again if documents of the run are left. If only the other counts differ and you know why ' +
        '(someone added or removed a record since the seed), delete that file to finish.'
    );
  }

  removeRunState(target);
  console.log(
    `Deleted ${ofRun.length}. Nothing of the run is left; other documents are unchanged ` +
      `(${before.students} students, ${before.templates} templates).`
  );
}

cleanup().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
