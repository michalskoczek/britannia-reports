/**
 * The only two places the performance scripts may touch.
 *
 * A fixed table, not a project parameter: there is no way to spell "production" on the command
 * line. The emulators run under the production project id (`britannia-reports`), so for that entry
 * it is the host that keeps the scripts away from real data, and `resolveTarget` checks it.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { emulators } = JSON.parse(readFileSync(new URL('../../../firebase.json', import.meta.url), 'utf8'));

const STAGING_PROJECT = 'britannia-reports-staging';

const TARGETS = {
  emulator: {
    name: 'emulator',
    projectId: 'britannia-reports',
    firestoreOrigin: `http://localhost:${emulators.firestore.port}`,
    authOrigin: `http://localhost:${emulators.auth.port}/identitytoolkit.googleapis.com`,
  },
  staging: {
    name: 'staging',
    projectId: STAGING_PROJECT,
    firestoreOrigin: 'https://firestore.googleapis.com',
    authOrigin: 'https://identitytoolkit.googleapis.com',
  },
};

/** Throws unless the target is the emulators on localhost, or the staging project. */
export function assertSafeTarget(target) {
  const local = [target.firestoreOrigin, target.authOrigin].every((origin) => new URL(origin).hostname === 'localhost');

  if (!local && target.projectId !== STAGING_PROJECT) {
    throw new Error(`Refusing project "${target.projectId}": outside localhost only ${STAGING_PROJECT} is allowed.`);
  }
}

export function resolveTarget(name) {
  if (!Object.hasOwn(TARGETS, name ?? '')) {
    throw new Error(`Unknown target "${name}". Use --target ${Object.keys(TARGETS).join(' or --target ')}.`);
  }

  const target = TARGETS[name];
  assertSafeTarget(target);

  return target;
}

/** `owner` skips the rules on the emulators; on staging a short-lived token of the signed-in gcloud user does. */
export function accessToken(target) {
  if (target.name === 'emulator') {
    return 'owner';
  }

  try {
    // One constant string through the shell: on Windows gcloud is a .cmd file, which cannot be spawned directly.
    return execFileSync('gcloud auth print-access-token', { encoding: 'utf8', shell: true }).trim();
  } catch {
    throw new Error('No Google Cloud access. Install Google Cloud CLI and run `gcloud auth login`.');
  }
}
