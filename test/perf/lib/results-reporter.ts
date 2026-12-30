import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';

import { Measurement, ProfileResults, RunInfo, toMarkdown } from './results';

const OUTPUT_DIR = join(__dirname, '..', '.output');

export const MEASUREMENTS = 'measurements';
export const PAGE_INFO = 'page-info';

export type PageInfo = Pick<RunInfo, 'target' | 'url' | 'bundle' | 'browser'>;

/** The commit that measured; a `-dirty` one had changes git does not hold. A git error must not cost the results. */
function currentCommit(): string {
  const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8' }).trim();

  try {
    return git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain', '--', 'test/perf') ? '-dirty' : '');
  } catch {
    return 'unknown';
  }
}

/**
 * Writes the measurements the tests attach to `test/perf/.output/` as JSON and as a Markdown table.
 * A reporter, because each profile runs in a worker of its own and only the reporter sees both.
 */
export default class ResultsReporter implements Reporter {
  private readonly startedAt = new Date();
  private readonly profiles = new Map<string, Measurement[]>();
  private readonly pages: PageInfo[] = [];
  private readonly notMeasured: string[] = [];

  public onTestEnd(test: TestCase, result: TestResult): void {
    const profile = test.parent.project()?.name ?? '';

    if (result.status !== 'passed') {
      this.notMeasured.push(`${profile}, ${test.title} (${result.status})`);
    }

    for (const { name, body } of result.attachments) {
      if (name === MEASUREMENTS && body) {
        const measurements = JSON.parse(body.toString()) as Measurement[];
        this.profiles.set(profile, [...(this.profiles.get(profile) ?? []), ...measurements]);
      }
      if (name === PAGE_INFO && body) {
        this.pages.push(JSON.parse(body.toString()) as PageInfo);
      }
    }
  }

  public onEnd({ status }: FullResult): void {
    if (this.pages.length === 0 || this.profiles.size === 0) {
      return;
    }

    const bundles = [...new Set(this.pages.map(({ bundle }) => bundle))];
    const info: RunInfo = {
      ...this.pages[0],
      // More than one name means a deploy landed in the middle and the run has to be repeated.
      bundle: bundles.join(' AND '),
      commit: currentCommit(),
      startedAt: this.startedAt.toISOString(),
      status,
    };
    const profiles: ProfileResults[] = [...this.profiles].map(([profile, measurements]) => ({ profile, measurements }));
    const file = join(OUTPUT_DIR, `results-${info.target}-${info.startedAt.replace(/[:.]/g, '-')}`);

    mkdirSync(OUTPUT_DIR, { recursive: true });
    writeFileSync(
      `${file}.json`,
      `${JSON.stringify({ info, notMeasured: this.notMeasured, profiles }, null, 2)}\n`,
      'utf8'
    );
    writeFileSync(`${file}.md`, toMarkdown(info, profiles, this.notMeasured), 'utf8');
    console.log(`\nResults (${status}): ${file}.md`);
  }
}
