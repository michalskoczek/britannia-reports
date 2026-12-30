/**
 * What was measured, and how it is judged. Pure, and free of TypeScript that Node cannot strip, so
 * `perf-tools.test.mjs` imports it directly.
 */

/** The number a verdict looks at: the middle run for a time, the worst one for a delay or a block. */
export type Judge = 'median' | 'slowest';

export interface Measurement {
  /** The target's number in the plan (`T1` to `T7`), or `null` for a number recorded for information. */
  target: string | null;
  what: string;
  /** Every run, in milliseconds. */
  runs: number[];
  /** Absent when the target has no limit on this device. */
  limit?: { ms: number; judge: Judge };
}

export interface ProfileResults {
  profile: string;
  measurements: Measurement[];
}

export interface RunInfo {
  target: string;
  url: string;
  bundle: string;
  browser: string;
  commit: string;
  startedAt: string;
  /** `passed` only when every scenario of this run was measured; a run can select fewer than all. */
  status: string;
}

export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export const slowest = (values: readonly number[]): number => Math.max(...values);

/** `true` met, `false` not met, `null` recorded without a verdict. A limit is exclusive for `median`, inclusive for `slowest`. */
export function isMet({ runs, limit }: Measurement): boolean | null {
  if (runs.length === 0) {
    throw new Error('A measurement without runs has no verdict.');
  }
  if (!limit) {
    return null;
  }

  return limit.judge === 'median' ? median(runs) < limit.ms : slowest(runs) <= limit.ms;
}

const VERDICTS = new Map<boolean | null, string>([
  [true, 'met'],
  [false, 'NOT MET'],
  [null, '–'],
]);

const limitText = ({ limit }: Measurement): string =>
  limit ? `${limit.judge === 'median' ? 'median under' : 'slowest up to'} ${limit.ms}` : '–';

/** `notMeasured` names the scenarios that did not pass: their rows are missing from the tables. */
export function toMarkdown(
  info: RunInfo,
  profiles: readonly ProfileResults[],
  notMeasured: readonly string[] = []
): string {
  const facts = Object.entries(info).map(([name, value]) => `- ${name}: ${value}`);
  const tables = profiles.map(({ profile, measurements }) => {
    const rows = [...measurements]
      .sort((a, b) => (a.target ?? 'T9').localeCompare(b.target ?? 'T9'))
      .map((measurement) => {
        const { target, what, runs } = measurement;
        const cells = [
          target ?? '',
          what,
          Math.round(median(runs)),
          Math.round(slowest(runs)),
          limitText(measurement),
          VERDICTS.get(isMet(measurement)),
          runs.map(Math.round).join(', '),
        ];

        return `| ${cells.join(' | ')} |`;
      });

    return [
      `## ${profile}`,
      '',
      '| # | What | Median (ms) | Slowest (ms) | Limit (ms) | Verdict | Runs |',
      '|---|---|---|---|---|---|---|',
      ...rows,
    ].join('\n');
  });

  const missing =
    notMeasured.length > 0
      ? [['**INCOMPLETE. Not measured:**', '', ...notMeasured.map((name) => `- ${name}`)].join('\n')]
      : [];

  return `${['# Measured results', facts.join('\n'), ...missing, ...tables].join('\n\n')}\n`;
}
