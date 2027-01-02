import { computed, Signal, signal, WritableSignal } from '@angular/core';
import {
  CambridgeExamArrayName,
  CambridgeExamTermValue,
  CambridgeGroupSettings,
  CambridgePdfDocument,
  CambridgeReportValue,
  GroupPdfDocument,
  ImportedCambridgeStudent,
  ImportWarning,
} from '../../model/cambridge-import.interface';
import { openWarnings } from '../../helper/cambridge/csv/open-warnings';
import { simplify } from '../../helper/students/filter-students';
import { toCalendarDate, toControlDate } from '../../helper/templates/calendar-date';

/** Which students the list shows. `toReview` and `reviewed` leave skipped students out. */
export type CambridgeGroupFilter = 'all' | 'toReview' | 'reviewed';

/** How far a student has got. A skipped student is neither to review nor reviewed. */
export type CambridgeStudentStatus = 'toReview' | 'reviewed' | 'skipped';

/** The one form the group shows its selected student in: `CambridgeReportComponent`'s seam. */
export interface CambridgeGroupForm {
  readReport(): CambridgeReportValue;
  writeReport(report: CambridgeReportValue): void;
  /** The PDF of the report the form holds, or `null` when the form is invalid. */
  buildPdf(): CambridgePdfDocument | null;
}

/** What `collectPdfs` gives: the PDFs, and the students who get none because their form is invalid. */
export interface CollectedGroupPdfs {
  documents: GroupPdfDocument[];
  /** Indexes of non-skipped students without a PDF (no name), in file order. */
  unnamed: number[];
}

/** The shared settings as the group's students hold them; a field the students disagree on is listed in `differing`. */
export interface CambridgeSharedSettings {
  settings: CambridgeGroupSettings;
  differing: ReadonlySet<keyof CambridgeGroupSettings>;
}

/** One row of the list. */
export interface CambridgeGroupRow {
  index: number;
  name: string;
  /** The scores of the student's tests, in skill order; `null` for an unmarked part. */
  scores: (number | null)[];
  status: CambridgeStudentStatus;
  /** How many of the student's warnings are still open: their field is empty in the current values. */
  warningCount: number;
}

/** The form's values as the teacher types, tagged with the student they belong to. */
interface LiveReport {
  index: number;
  report: CambridgeReportValue;
}

const SKILL_ARRAYS: readonly CambridgeExamArrayName[] = [
  'listeningA1Array',
  'writingAndReadingA1Array',
  'speakingA1Array',
  'listeningA2B1Array',
  'readingA2B1Array',
  'writingA2B1Array',
  'speakingA2B1Array',
  'listeningB2C1Array',
  'readingB2C1Array',
  'useOfEnglishB2C1Array',
  'writingB2C1Array',
  'speakingB2C1Array',
];

/** A shared setting of one report, in the shape `CambridgeGroupSettings` holds it. */
const settingOf = (report: CambridgeReportValue, field: keyof CambridgeGroupSettings): string | string[] | null => {
  switch (field) {
    case 'date':
      return toCalendarDate(report.date);
    case 'teachers':
      return report.teachers && report.teachers.length > 0 ? [...report.teachers] : null;
    default:
      return report[field];
  }
};

const sameSetting = (a: string | string[] | null, b: string | string[] | null): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

/** Whether a shared setting holds anything: an empty one leaves the students' own values alone. */
export const isSet = (value: string | string[] | null): boolean =>
  value !== null && value !== '' && !(Array.isArray(value) && value.length === 0);

/**
 * One uploaded Cambridge group (S-15): the students read from the file, their review status and
 * which of them the form shows. Created per upload and owned by `CambridgeReportComponent`; nothing
 * here is stored.
 *
 * The form shows one student at a time. Once connected (`connect`), every switch first saves the
 * form into the current student's report and then writes the next student's report into the form,
 * so an edit survives going to another student and back. A student once approved stays reviewed
 * after a later edit.
 */
export class CambridgeGroup {
  /** Each student's report as last saved from the form; starts as the file gave it. */
  public readonly reports: WritableSignal<readonly CambridgeReportValue[]>;

  /** The index, in `students`, of the student the form shows. */
  public readonly selectedIndex: WritableSignal<number> = signal(0);

  /** The indexes of the skipped students. */
  public readonly skipped: WritableSignal<ReadonlySet<number>> = signal<ReadonlySet<number>>(new Set());

  /** The indexes of the students the teacher approved. */
  public readonly reviewed: WritableSignal<ReadonlySet<number>> = signal<ReadonlySet<number>>(new Set());

  public readonly search: WritableSignal<string> = signal('');
  public readonly filter: WritableSignal<CambridgeGroupFilter> = signal<CambridgeGroupFilter>('all');

  /** Whether the student the form shows is skipped: such a student has no PDF. */
  public readonly selectedSkipped: Signal<boolean> = computed(() => this.skipped().has(this.selectedIndex()));

  public readonly selected: Signal<ImportedCambridgeStudent> = computed(() => this.students[this.selectedIndex()]);

  /**
   * Per student, the warnings of the file whose field is still empty (S-22): from the saved report,
   * and for the selected student from the form as the teacher types.
   */
  public readonly openWarnings: Signal<readonly ImportWarning[][]> = computed(() =>
    this.students.map((student: ImportedCambridgeStudent, index: number) =>
      openWarnings(student.warnings, this.currentReport(index))
    )
  );

  /** The selected student's open warnings: what the warnings box lists. */
  public readonly selectedWarnings: Signal<ImportWarning[]> = computed(() => this.openWarnings()[this.selectedIndex()]);

  public readonly total: number;

  /** The exam types of the file, each once, in file order. */
  public readonly examTypes: readonly string[];

  public readonly statuses: Signal<readonly CambridgeStudentStatus[]> = computed(() =>
    this.students.map((_student: ImportedCambridgeStudent, index: number) => this.statusOf(index))
  );

  public readonly counts: Signal<Record<CambridgeGroupFilter, number>> = computed(() => {
    const statuses: readonly CambridgeStudentStatus[] = this.statuses();

    return {
      all: statuses.length,
      toReview: statuses.filter((status: CambridgeStudentStatus) => status === 'toReview').length,
      reviewed: statuses.filter((status: CambridgeStudentStatus) => status === 'reviewed').length,
    };
  });

  /** The students who get a report: everyone but the skipped. "Reviewed N of M" counts against it. */
  public readonly activeCount: Signal<number> = computed(() => this.total - this.skipped().size);

  /** How many PDFs the group download makes at most: one per student who is not skipped. */
  public readonly pdfCount: Signal<number> = this.activeCount;

  /** The list as filtered and searched, in file order. */
  public readonly rows: Signal<readonly CambridgeGroupRow[]> = computed(() => {
    const query: string = simplify(this.search()).trim();
    const filter: CambridgeGroupFilter = this.filter();
    const statuses: readonly CambridgeStudentStatus[] = this.statuses();
    const reports: readonly CambridgeReportValue[] = this.reports();
    const open: readonly ImportWarning[][] = this.openWarnings();

    return this.students
      .map((_student: ImportedCambridgeStudent, index: number) => ({
        index,
        name: reports[index].studentName ?? '',
        scores: SKILL_ARRAYS.flatMap((arrayName: CambridgeExamArrayName) =>
          reports[index][arrayName].map((term: CambridgeExamTermValue) => term.score)
        ),
        status: statuses[index],
        warningCount: open[index].length,
      }))
      .filter((row: CambridgeGroupRow) => filter === 'all' || row.status === filter)
      .filter((row: CambridgeGroupRow) => simplify(row.name).includes(query));
  });

  /** The selected student's place in the list as filtered, or -1 when the filter hides them. */
  public readonly positionInList: Signal<number> = computed(() =>
    this.rows().findIndex((row: CambridgeGroupRow) => row.index === this.selectedIndex())
  );

  public readonly hasPrevious: Signal<boolean> = computed(() => this.neighbour(-1) !== null);
  public readonly hasNext: Signal<boolean> = computed(() => this.neighbour(1) !== null);

  /** The settings every student shares; a field they disagree on is empty and listed as differing. */
  public readonly sharedSettings: Signal<CambridgeSharedSettings> = computed(() => {
    const reports: readonly CambridgeReportValue[] = this.reports();
    const differing = new Set<keyof CambridgeGroupSettings>();
    const shared = (field: keyof CambridgeGroupSettings): string | string[] | null => {
      const first: string | string[] | null = settingOf(reports[0], field);

      if (reports.every((report: CambridgeReportValue) => sameSetting(settingOf(report, field), first))) {
        return first;
      }

      differing.add(field);
      return null;
    };

    const settings: CambridgeGroupSettings = {
      date: shared('date') as string | null,
      course: shared('course') as string | null,
      teachers: shared('teachers') as string[] | null,
      signature: shared('signature') as string | null,
    };

    return { settings, differing };
  });

  /** The selected student's values as the form last reported them; see `trackSelected`. */
  private readonly live: WritableSignal<LiveReport | null> = signal<LiveReport | null>(null);

  private form: CambridgeGroupForm | null = null;

  constructor(
    public readonly fileName: string,
    public readonly students: readonly ImportedCambridgeStudent[]
  ) {
    this.total = students.length;
    this.reports = signal(students.map((student: ImportedCambridgeStudent) => student.report));
    this.examTypes = [
      ...new Set(
        students
          .map((student: ImportedCambridgeStudent) => student.report.typeOfExam)
          .filter((type: string | null): type is string => !!type)
      ),
    ];
  }

  /** Ties the group to the form that shows it and writes the selected student into it. */
  public connect(form: CambridgeGroupForm): void {
    this.form = form;
    form.writeReport(this.reports()[this.selectedIndex()]);
  }

  public statusOf(index: number): CambridgeStudentStatus {
    if (this.skipped().has(index)) {
      return 'skipped';
    }

    return this.reviewed().has(index) ? 'reviewed' : 'toReview';
  }

  /**
   * The form's current values, from its every change (S-22). They are taken as the selected
   * student's: while `collectPdfs` writes other students into the form they are briefly someone
   * else's, and its final write of the selected student puts them right again.
   */
  public trackSelected(report: CambridgeReportValue): void {
    this.live.set({ index: this.selectedIndex(), report });
  }

  /** A student's values: the form's for the selected student once it has reported them, else the saved report. */
  public currentReport(index: number): CambridgeReportValue {
    const live: LiveReport | null = this.live();

    return live !== null && live.index === index && index === this.selectedIndex()
      ? live.report
      : this.reports()[index];
  }

  /** Shows another student, after saving the form into the current one. */
  public select(index: number): void {
    if (index < 0 || index >= this.total || index === this.selectedIndex()) {
      return;
    }

    this.saveSelected();
    this.selectedIndex.set(index);
    this.form?.writeReport(this.reports()[index]);
  }

  public previous(): void {
    const index: number | null = this.neighbour(-1);

    if (index !== null) {
      this.select(index);
    }
  }

  public next(): void {
    const index: number | null = this.neighbour(1);

    if (index !== null) {
      this.select(index);
    }
  }

  /** Skips the selected student: no report, out of "to review". */
  public skip(): void {
    this.toggle(this.skipped, this.selectedIndex(), true);
  }

  public restore(): void {
    this.toggle(this.skipped, this.selectedIndex(), false);
  }

  /**
   * Marks the selected student as reviewed and moves on to the next student, in file order and
   * round to the start, who is neither reviewed nor skipped. With none left the form stays.
   */
  public approve(): void {
    const current: number = this.selectedIndex();

    this.toggle(this.reviewed, current, true);

    for (let step = 1; step < this.total; step++) {
      const index: number = (current + step) % this.total;

      if (this.statusOf(index) === 'toReview') {
        this.select(index);
        return;
      }
    }
  }

  /**
   * Writes the set fields of `settings` into every student's report; an empty field leaves each
   * student's own value. Never the exam type and never a test: those stay per student.
   */
  public applySettings(settings: CambridgeGroupSettings): void {
    this.saveSelected();

    const patch: Partial<CambridgeReportValue> = {};

    if (isSet(settings.date)) {
      patch.date = toControlDate(settings.date);
    }

    if (isSet(settings.course)) {
      patch.course = settings.course;
    }

    if (isSet(settings.teachers)) {
      patch.teachers = [...(settings.teachers ?? [])];
    }

    if (isSet(settings.signature)) {
      patch.signature = settings.signature;
    }

    this.reports.update((reports: readonly CambridgeReportValue[]) =>
      reports.map((report: CambridgeReportValue) => ({ ...report, ...patch }))
    );
    this.form?.writeReport(this.reports()[this.selectedIndex()]);
  }

  /**
   * The PDFs of every student who is not skipped, in file order (S-16). Saves the form into the
   * selected student first, writes each student into the form and builds their PDF, then writes the
   * selected student back, all in one task, so the screen never shows another student. A student
   * whose form is invalid gets no PDF and is listed in `unnamed`.
   */
  public collectPdfs(): CollectedGroupPdfs {
    const collected: CollectedGroupPdfs = { documents: [], unnamed: [] };
    const form: CambridgeGroupForm | null = this.form;

    if (!form) {
      return collected;
    }

    this.saveSelected();

    const reports: readonly CambridgeReportValue[] = this.reports();
    const skipped: ReadonlySet<number> = this.skipped();

    try {
      reports.forEach((report: CambridgeReportValue, index: number) => {
        if (skipped.has(index)) {
          return;
        }

        form.writeReport(report);
        const document: CambridgePdfDocument | null = form.buildPdf();

        if (document) {
          collected.documents.push({ index, name: report.studentName ?? '', document });
        } else {
          collected.unnamed.push(index);
        }
      });
    } finally {
      form.writeReport(reports[this.selectedIndex()]);
    }

    return collected;
  }

  /** Saves the form into the selected student's report. */
  public saveSelected(): void {
    if (!this.form) {
      return;
    }

    const report: CambridgeReportValue = this.form.readReport();
    const index: number = this.selectedIndex();

    this.reports.update((reports: readonly CambridgeReportValue[]) =>
      reports.map((each: CambridgeReportValue, at: number) => (at === index ? report : each))
    );
  }

  /** The student before or after the selected one in the list as filtered, or `null`. */
  private neighbour(direction: 1 | -1): number | null {
    const rows: readonly CambridgeGroupRow[] = this.rows();
    const position: number = this.positionInList();

    if (position === -1) {
      return direction === 1 && rows.length > 0 ? rows[0].index : null;
    }

    return rows[position + direction]?.index ?? null;
  }

  private toggle(set: WritableSignal<ReadonlySet<number>>, index: number, on: boolean): void {
    set.update((current: ReadonlySet<number>) => {
      const next = new Set<number>(current);

      if (on) {
        next.add(index);
      } else {
        next.delete(index);
      }

      return next;
    });
  }
}
