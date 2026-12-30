/** What clean-up has to know about a seeded run, kept in the gitignored `.output/`, one file per target. */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUTPUT_DIR = fileURLToPath(new URL('../.output/', import.meta.url));

export const stateFile = (target) => `${OUTPUT_DIR}run-${target.name}.json`;

export const hasRunState = (target) => existsSync(stateFile(target));

export function readRunState(target) {
  if (!hasRunState(target)) {
    throw new Error(`No seeded run on record for ${target.name} (${stateFile(target)}).`);
  }

  return JSON.parse(readFileSync(stateFile(target), 'utf8'));
}

export function writeRunState(target, state) {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(stateFile(target), `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}

export const removeRunState = (target) => rmSync(stateFile(target));
