import { TestBed } from '@angular/core/testing';
import { ReportTemplateHandoffService } from './report-template-handoff.service';

describe('ReportTemplateHandoffService', () => {
  let service: ReportTemplateHandoffService;

  beforeEach(() => {
    service = TestBed.inject(ReportTemplateHandoffService);
  });

  it('holds nothing at the start', () => {
    expect(service.templateId()).toBeNull();
    expect(service.take()).toBeNull();
  });

  it('hands a requested id over once', () => {
    service.request('klasa 5');

    expect(service.templateId()).toBe('klasa 5');
    expect(service.take()).toBe('klasa 5');
    expect(service.take()).toBeNull();
    expect(service.templateId()).toBeNull();
  });

  it('keeps only the latest request', () => {
    service.request('klasa 5');
    service.request('klasa 6');

    expect(service.take()).toBe('klasa 6');
  });

  it('drops a waiting id on clear', () => {
    service.request('klasa 5');
    service.clear();

    expect(service.take()).toBeNull();
  });
});
