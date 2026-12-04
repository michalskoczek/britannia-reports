import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { ReportTemplate } from '../../model/report-template.interface';
import { translateTestingProviders } from '../../shared/testing/translate-testing';
import { TEMPLATE_DOMAIN_DEFAULTS } from '../template-domain';
import { TemplatesResult, TemplatesService } from '../templates.service';
import { TemplateListComponent } from './template-list.component';

describe('TemplateListComponent', () => {
  const template = (id: string): ReportTemplate => ({
    id,
    name: `Template ${id}`,
    fields: { ...TEMPLATE_DOMAIN_DEFAULTS },
    createdAt: null,
  });

  let templates: WritableSignal<readonly ReportTemplate[]>;
  let service: { templates: typeof templates; hasFreshTemplates: jasmine.Spy; load: jasmine.Spy; remove: jasmine.Spy };
  let snackBar: { open: jasmine.Spy };
  let dialog: { open: jasmine.Spy };
  let fixture: ComponentFixture<TemplateListComponent>;

  const text = (): string => fixture.nativeElement.textContent;
  const names = (): string[] =>
    Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.name')).map((name: HTMLElement) =>
      name.textContent!.trim(),
    );
  const buttons = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll('button'));

  const settle = async (): Promise<void> => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const render = async (): Promise<void> => {
    fixture = TestBed.createComponent(TemplateListComponent);
    fixture.detectChanges();
    await settle();
  };

  beforeEach(() => {
    templates = signal<readonly ReportTemplate[]>([template('a'), template('b')]);
    service = {
      templates,
      hasFreshTemplates: jasmine.createSpy('hasFreshTemplates').and.returnValue(false),
      load: jasmine.createSpy('load').and.callFake(async () => ({ ok: true, value: templates() })),
      remove: jasmine.createSpy('remove').and.resolveTo({ ok: true, value: undefined }),
    };
    snackBar = { open: jasmine.createSpy('open') };
    dialog = { open: jasmine.createSpy('open').and.returnValue({ afterClosed: () => of(true) }) };

    TestBed.configureTestingModule({
      imports: [TemplateListComponent],
      providers: [
        ...translateTestingProviders,
        { provide: TemplatesService, useValue: service },
        { provide: MatSnackBar, useValue: snackBar },
        { provide: MatDialog, useValue: dialog },
      ],
    });
  });

  it('lists the saved templates', async () => {
    await render();

    expect(service.load).toHaveBeenCalledTimes(1);
    expect(names()).toEqual(['Template a', 'Template b']);
  });

  it('names the template in each Delete button for screen readers', async () => {
    await render();

    expect(buttons().map((button: HTMLButtonElement) => button.getAttribute('aria-label'))).toEqual([
      'templates.deleteNamed',
      'templates.deleteNamed',
    ]);
  });

  it('does not read again when the list is already loaded', async () => {
    service.hasFreshTemplates.and.returnValue(true);

    await render();

    expect(service.load).not.toHaveBeenCalled();
    expect(names().length).toBe(2);
  });

  it('says it is loading until the list arrives', async () => {
    let finish!: (result: TemplatesResult<readonly ReportTemplate[]>) => void;
    service.load.and.returnValue(new Promise((resolve) => (finish = resolve)));

    fixture = TestBed.createComponent(TemplateListComponent);
    fixture.detectChanges();

    expect(text()).toContain('templates.loading');
    expect(names()).toEqual([]);

    finish({ ok: true, value: templates() });
    await settle();

    expect(text()).not.toContain('templates.loading');
    expect(names().length).toBe(2);
  });

  it('points to the semester report when there are no templates', async () => {
    templates.set([]);

    await render();

    expect(text()).toContain('templates.listEmpty');
  });

  it('explains a failed load and recovers on retry', async () => {
    service.load.and.resolveTo({ ok: false, failure: 'offline' });

    await render();

    expect(text()).toContain('templates.errors.offline');
    expect(text()).not.toContain('templates.listEmpty');
    expect(names()).toEqual([]);

    service.load.and.resolveTo({ ok: true, value: templates() });
    buttons()[0].click();
    await settle();

    expect(text()).not.toContain('templates.errors.offline');
    expect(names().length).toBe(2);
  });

  it('deletes the template the teacher confirmed', async () => {
    await render();
    buttons()[1].click();
    await settle();

    const { data } = dialog.open.calls.mostRecent().args[1];
    expect(data.messageKey).toBe('templates.confirmDelete.message');
    expect(data.messageParams).toEqual({ name: 'Template b' });

    expect(service.remove).toHaveBeenCalledOnceWith('b');
    expect(snackBar.open.calls.mostRecent().args[0]).toBe('templates.deleted');
  });

  it('deletes nothing on cancel or Escape', async () => {
    await render();

    for (const answer of [false, undefined]) {
      dialog.open.and.returnValue({ afterClosed: () => of(answer) });
      buttons()[0].click();
      await settle();
    }

    expect(dialog.open).toHaveBeenCalledTimes(2);
    expect(service.remove).not.toHaveBeenCalled();
  });

  it('blocks a second delete while one is in flight, then reports a failure', async () => {
    let finish!: (result: TemplatesResult<void>) => void;
    service.remove.and.returnValue(new Promise((resolve) => (finish = resolve)));

    await render();
    buttons()[0].click();
    await settle();

    expect(buttons().every((button: HTMLButtonElement) => button.disabled)).toBeTrue();

    finish({ ok: false, failure: 'permission-denied' });
    await settle();

    expect(buttons().some((button: HTMLButtonElement) => button.disabled)).toBeFalse();
    expect(snackBar.open.calls.mostRecent().args[0]).toBe('templates.errors.permissionDenied');
    expect(names().length).toBe(2);
  });
});
