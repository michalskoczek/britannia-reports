import { TestBed } from '@angular/core/testing';
import { ReportStudentHandoffService } from './report-student-handoff.service';

describe('ReportStudentHandoffService', () => {
  let service: ReportStudentHandoffService;

  beforeEach(() => {
    service = TestBed.inject(ReportStudentHandoffService);
  });

  it('holds nothing at the start', () => {
    expect(service.studentId()).toBeNull();
    expect(service.take()).toBeNull();
  });

  it('hands a requested id over once', () => {
    service.request('jan');

    expect(service.studentId()).toBe('jan');
    expect(service.take()).toBe('jan');
    expect(service.take()).toBeNull();
    expect(service.studentId()).toBeNull();
  });

  it('keeps only the latest request', () => {
    service.request('jan');
    service.request('zosia');

    expect(service.take()).toBe('zosia');
  });

  it('drops a waiting id on clear', () => {
    service.request('jan');
    service.clear();

    expect(service.take()).toBeNull();
  });
});
