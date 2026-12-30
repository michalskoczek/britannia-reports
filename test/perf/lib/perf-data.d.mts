/** Types of the two builders the measurement spec uses; the app's `tsconfig.json` does not read JavaScript. */
export const STUDENT_COUNT: number;
export const TEMPLATES_PER_KIND: number;
export function namePrefix(runId: string): string;
export function buildGroupCsv(runId: string, studentCount: number): string;
