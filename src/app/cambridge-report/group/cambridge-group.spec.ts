import { CambridgeGroup, CambridgeGroupForm } from './cambridge-group';
import {
  CambridgePdfDocument,
  CambridgeReportValue,
  GroupPdfDocument,
  ImportedCambridgeStudent,
} from '../../model/cambridge-import.interface';
import { emptyCambridgeReport } from '../../helper/cambridge/csv/read-cambridge-csv';
import { courses, teachers } from '../../shared/select-values';
import { WARNING_KEYS } from '../../helper/cambridge/csv/match-options';

const student = (row: number, name: string, overrides: Partial<CambridgeReportValue> = {}): ImportedCambridgeStudent => ({
  row,
  report: {
    ...emptyCambridgeReport(),
    studentName: name,
    date: new Date(2026, 5, 10),
    course: courses[0],
    teachers: [teachers[0]],
    signature: teachers[0],
    typeOfExam: 'Cambridge STARTERS',
    listeningA1Array: [{ date: new Date(2026, 5, 10), score: 70, result: null }],
    ...overrides,
  },
  warnings: [],
});

/** A stand-in for the form: holds one report, as the component's seam does. */
class FakeForm implements CambridgeGroupForm {
  public shown: CambridgeReportValue | null = null;
  public writes = 0;

  public readReport(): CambridgeReportValue {
    return { ...this.shown! };
  }

  public writeReport(report: CambridgeReportValue): void {
    this.shown = { ...report };
    this.writes++;
  }

  /** A "PDF" of what the form shows; `null` for a student without a name, as the real form is invalid. */
  public buildPdf(): CambridgePdfDocument | null {
    const name: string | null = this.shown?.studentName ?? null;

    return name ? { definition: { ...this.shown }, fileName: name } : null;
  }
}

describe('CambridgeGroup', () => {
  let group: CambridgeGroup;
  let form: FakeForm;

  beforeEach(() => {
    group = new CambridgeGroup('grupa.csv', [
      student(2, 'Anna Alaniak'),
      student(3, 'Łukasz Żak'),
      student(4, 'Zuza Adamska', { typeOfExam: 'Cambridge MOVERS' }),
    ]);
    form = new FakeForm();
    group.connect(form);
  });

  it('writes the first student into the form on connect', () => {
    expect(form.shown?.studentName).toBe('Anna Alaniak');
    expect(group.selectedIndex()).toBe(0);
  });

  it('lists the exam types of the file once each', () => {
    expect(group.examTypes).toEqual(['Cambridge STARTERS', 'Cambridge MOVERS']);
  });

  describe('switching students', () => {
    it('keeps an edit when going to another student and back', () => {
      form.shown = { ...form.shown!, course: courses[3] };

      group.select(2);
      expect(form.shown?.studentName).toBe('Zuza Adamska');

      group.select(0);
      expect(form.shown?.course).toBe(courses[3]);
    });

    it('does nothing for the student already shown or an index outside the group', () => {
      const writes: number = form.writes;

      group.select(0);
      group.select(9);

      expect(form.writes).toBe(writes);
    });

    it('moves to the previous and next student of the filtered list', () => {
      expect(group.hasPrevious()).toBeFalse();

      group.next();
      expect(group.selectedIndex()).toBe(1);

      group.next();
      group.next();
      expect(group.selectedIndex()).toBe(2);
      expect(group.hasNext()).toBeFalse();

      group.previous();
      expect(group.selectedIndex()).toBe(1);
    });
  });

  describe('status and counts', () => {
    it('starts with everyone to review', () => {
      expect(group.counts()).toEqual({ all: 3, toReview: 3, reviewed: 0 });
      expect(group.activeCount()).toBe(3);
    });

    it('takes a skipped student out of "to review" and out of the count of reports, and back on restore', () => {
      group.skip();

      expect(group.statusOf(0)).toBe('skipped');
      expect(group.counts()).toEqual({ all: 3, toReview: 2, reviewed: 0 });
      expect(group.activeCount()).toBe(2);
      expect(group.selectedSkipped()).toBeTrue();

      group.restore();

      expect(group.statusOf(0)).toBe('toReview');
      expect(group.selectedSkipped()).toBeFalse();
    });

    it('approves the student and moves to the next one still to review, skipping the skipped', () => {
      group.select(1);
      group.skip();
      group.select(0);

      group.approve();

      expect(group.statusOf(0)).toBe('reviewed');
      expect(group.selectedIndex()).toBe(2);

      group.approve();

      // Nobody is left to review: the form stays on the last approved student.
      expect(group.selectedIndex()).toBe(2);
      expect(group.counts()).toEqual({ all: 3, toReview: 0, reviewed: 2 });
    });

    it('goes round to the start of the file to find a student to review', () => {
      group.select(2);
      group.approve();

      expect(group.selectedIndex()).toBe(0);
    });

    it('keeps a reviewed student reviewed after a later edit', () => {
      group.approve();
      group.select(0);
      form.shown = { ...form.shown!, studentName: 'Anna Alaniak-Nowak' };
      group.select(1);

      expect(group.statusOf(0)).toBe('reviewed');
    });
  });

  describe('the list', () => {
    it('filters by status', () => {
      group.approve();

      group.filter.set('reviewed');
      expect(group.rows().map((row) => row.index)).toEqual([0]);

      group.filter.set('toReview');
      expect(group.rows().map((row) => row.index)).toEqual([1, 2]);
    });

    it('searches names ignoring case and Polish diacritics', () => {
      group.search.set('zak');
      expect(group.rows().map((row) => row.name)).toEqual(['Łukasz Żak']);

      group.search.set('ADAM');
      expect(group.rows().map((row) => row.name)).toEqual(['Zuza Adamska']);
    });

    it('shows the scores of each row, an unmarked part as null', () => {
      const unmarked = new CambridgeGroup('x.csv', [
        student(2, 'A', { listeningA1Array: [{ date: null, score: null, result: null }] }),
      ]);

      expect(unmarked.rows()[0].scores).toEqual([null]);
    });

    it('starts "next" from the top of the list when the filter hides the selected student', () => {
      group.approve();
      group.select(0);
      group.filter.set('toReview');

      expect(group.positionInList()).toBe(-1);

      group.next();
      expect(group.selectedIndex()).toBe(1);
    });
  });

  describe('shared settings', () => {
    it('gives a value every student agrees on and marks the others as differing', () => {
      const mixed = new CambridgeGroup('x.csv', [
        student(2, 'A'),
        student(3, 'B', { course: courses[1] }),
      ]);

      const { settings, differing } = mixed.sharedSettings();

      expect(settings.date).toBe('2026-06-10');
      expect(settings.teachers).toEqual([teachers[0]]);
      expect(settings.course).toBeNull();
      expect([...differing]).toEqual(['course']);
    });

    it('writes a set field into every student and leaves exam types and scores alone', () => {
      group.applySettings({ date: '2026-06-20', course: courses[2], teachers: [teachers[1]], signature: teachers[1] });

      group.reports().forEach((report: CambridgeReportValue) => {
        expect(report.date).toEqual(new Date(2026, 5, 20));
        expect(report.course).toBe(courses[2]);
        expect(report.teachers).toEqual([teachers[1]]);
        expect(report.signature).toBe(teachers[1]);
        expect(report.listeningA1Array[0].score).toBe(70);
      });
      expect(group.reports()[2].typeOfExam).toBe('Cambridge MOVERS');
      expect(form.shown?.course).toBe(courses[2]);
    });

    it('keeps each student\'s own value for an empty field', () => {
      group.applySettings({ date: null, course: courses[2], teachers: [], signature: null });

      expect(group.reports()[0].signature).toBe(teachers[0]);
      expect(group.reports()[0].teachers).toEqual([teachers[0]]);
      expect(group.reports()[0].date).toEqual(new Date(2026, 5, 10));
    });

    it('keeps an unsaved edit of the student on screen when settings are applied', () => {
      form.shown = { ...form.shown!, studentName: 'Anna Poprawiona' };

      group.applySettings({ date: null, course: courses[2], teachers: null, signature: null });

      expect(form.shown?.studentName).toBe('Anna Poprawiona');
    });
  });
  describe('collecting the PDFs', () => {
    const names = (documents: GroupPdfDocument[]): string[] =>
      documents.map((document: GroupPdfDocument) => document.name);

    it('builds one PDF per student in file order', () => {
      const { documents, unnamed } = group.collectPdfs();

      expect(names(documents)).toEqual(['Anna Alaniak', 'Łukasz Żak', 'Zuza Adamska']);
      expect(documents.map((document: GroupPdfDocument) => document.index)).toEqual([0, 1, 2]);
      expect(documents[2].document.fileName).toBe('Zuza Adamska');
      expect(unnamed).toEqual([]);
    });

    it('leaves skipped students out', () => {
      group.select(1);
      group.skip();

      expect(names(group.collectPdfs().documents)).toEqual(['Anna Alaniak', 'Zuza Adamska']);
      expect(group.pdfCount()).toBe(2);
    });

    it('lists a student without a name instead of building their PDF', () => {
      group.select(1);
      form.shown = { ...form.shown!, studentName: null };

      const { documents, unnamed } = group.collectPdfs();

      expect(names(documents)).toEqual(['Anna Alaniak', 'Zuza Adamska']);
      expect(unnamed).toEqual([1]);
    });

    it('prints the unsaved edit of the student on screen and shows them again afterwards', () => {
      group.select(2);
      form.shown = { ...form.shown!, course: courses[3] };

      const { documents } = group.collectPdfs();

      expect((documents[2].document.definition as CambridgeReportValue).course).toBe(courses[3]);
      expect(group.selectedIndex()).toBe(2);
      expect(form.shown?.studentName).toBe('Zuza Adamska');
      expect(form.shown?.course).toBe(courses[3]);
    });

    it('shows the selected student again when building a PDF throws', () => {
      group.select(1);
      spyOn(form, 'buildPdf').and.throwError('pdf');

      expect(() => group.collectPdfs()).toThrowError('pdf');
      expect(form.shown?.studentName).toBe('Łukasz Żak');
    });
  });

  describe('open warnings', () => {
    /** A form that reports every write back to the group, as the component's `valueChanges` does. */
    class TrackingForm extends FakeForm {
      public tracked: CambridgeGroup | null = null;

      public override writeReport(report: CambridgeReportValue): void {
        super.writeReport(report);
        this.tracked?.trackSelected(this.readReport());
      }

      /** The teacher types: the form changes and reports it. */
      public type(patch: Partial<CambridgeReportValue>): void {
        this.shown = { ...this.shown!, ...patch };
        this.tracked?.trackSelected(this.readReport());
      }
    }

    let tracking: TrackingForm;

    const withWarnings = (row: number, name: string): ImportedCambridgeStudent => ({
      ...student(row, name, { class: null, signature: null }),
      warnings: [
        { field: WARNING_KEYS.class, original: '3b' },
        { field: WARNING_KEYS.signature, original: 'X' },
      ],
    });

    beforeEach(() => {
      group = new CambridgeGroup('grupa.csv', [withWarnings(2, 'Anna Alaniak'), withWarnings(3, 'Łukasz Żak')]);
      tracking = new TrackingForm();
      tracking.tracked = group;
      group.connect(tracking);
    });

    const counts = (): number[] => group.rows().map((row) => row.warningCount);

    it('starts with every warning of the file open', () => {
      expect(group.selectedWarnings().map((warning) => warning.original)).toEqual(['3b', 'X']);
      expect(counts()).toEqual([2, 2]);
    });

    it('settles a warning as the teacher fills its field, before any switch', () => {
      tracking.type({ class: '3b' });

      expect(group.selectedWarnings().map((warning) => warning.original)).toEqual(['X']);
      expect(counts()).toEqual([1, 2]);

      tracking.type({ signature: teachers[0] });
      expect(group.selectedWarnings()).toEqual([]);
      expect(counts()).toEqual([0, 2]);
    });

    it('brings a warning back when its field is cleared', () => {
      tracking.type({ class: '3b' });
      tracking.type({ class: null });

      expect(counts()).toEqual([2, 2]);
    });

    it('keeps each student\'s own warnings across a switch', () => {
      tracking.type({ class: '3b' });
      group.select(1);

      expect(group.selectedWarnings()).toHaveSize(2);
      expect(counts()).toEqual([1, 2]);

      group.select(0);
      expect(group.selectedWarnings().map((warning) => warning.original)).toEqual(['X']);
    });

    it('uses the form\'s values only for the selected student', () => {
      group.trackSelected({ ...group.reports()[0], class: '3b', signature: teachers[0] });

      expect(group.currentReport(0).class).toBe('3b');
      expect(group.currentReport(1).class).toBeNull();
    });

    it('leaves the selected student\'s values in place after collecting the PDFs', () => {
      group.select(1);
      tracking.type({ class: '3b' });

      group.collectPdfs();

      expect(group.selectedIndex()).toBe(1);
      expect(group.currentReport(1).class).toBe('3b');
      expect(counts()).toEqual([2, 1]);
    });
  });
});
