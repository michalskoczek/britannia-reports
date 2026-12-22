import { TestBed } from '@angular/core/testing';
import { ReportStudentHandoffService } from './report-student-handoff.service';

describe('ReportStudentHandoffService', () => {
  let service: ReportStudentHandoffService;

  beforeEach(() => {
    service = TestBed.inject(ReportStudentHandoffService);
  });

  it('holds nothing at the start', () => {
    expect(service.studentId()).toBeNull();
    expect(service.reportId()).toBeNull();
    expect(service.take()).toBeNull();
  });

  it('hands a requested id over once, and forgets the report with it', () => {
    service.request('jan', 'cambridge');

    expect(service.studentId()).toBe('jan');
    expect(service.reportId()).toBe('cambridge');
    expect(service.take()).toBe('jan');
    expect(service.take()).toBeNull();
    expect(service.studentId()).toBeNull();
    expect(service.reportId()).toBeNull();
  });

  it('keeps only the latest request', () => {
    service.request('jan', 'cambridge');
    service.request('zosia', 'semester-report');

    expect(service.reportId()).toBe('semester-report');
    expect(service.take()).toBe('zosia');
  });

  it('drops a waiting id on clear', () => {
    service.request('jan', 'cambridge');
    service.clear();

    expect(service.reportId()).toBeNull();
    expect(service.take()).toBeNull();
  });
});
