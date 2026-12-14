import { TestBed } from '@angular/core/testing';
import { ReportTemplateHandoffService } from './report-template-handoff.service';

describe('ReportTemplateHandoffService', () => {
  let service: ReportTemplateHandoffService;

  beforeEach(() => {
    service = TestBed.inject(ReportTemplateHandoffService);
  });

  it('holds nothing at the start', () => {
    expect(service.templateId()).toBeNull();
    expect(service.kind()).toBeNull();
    expect(service.take()).toBeNull();
  });

  it('hands a requested id over once', () => {
    service.request('klasa 5', 'semester');

    expect(service.templateId()).toBe('klasa 5');
    expect(service.kind()).toBe('semester');
    expect(service.take()).toBe('klasa 5');
    expect(service.take()).toBeNull();
    expect(service.templateId()).toBeNull();
    expect(service.kind()).toBeNull();
  });

  it('keeps only the latest request', () => {
    service.request('klasa 5', 'semester');
    service.request('year|klasa 6', 'year');

    expect(service.kind()).toBe('year');
    expect(service.take()).toBe('year|klasa 6');
  });

  it('drops a waiting id on clear', () => {
    service.request('klasa 5', 'semester');
    service.clear();

    expect(service.kind()).toBeNull();
    expect(service.take()).toBeNull();
  });
});
