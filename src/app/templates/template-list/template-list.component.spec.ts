import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AbstractControl } from '@angular/forms';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { SnackbarService } from '../../shared/services/snackbar.service';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { ReportTemplate as AnyTemplate, ReportTemplateOf } from '../../model/report-template.interface';

type ReportTemplate = ReportTemplateOf<'semester'>;
import { LayoutService } from '../../shared/services/layout.service';
import { translateTestingProviders } from '../../shared/testing/translate-testing';
import { animationsDisabledTestingProviders } from '../../shared/testing/animations-testing';
import { ReportFormSource, UnsavedReportService } from '../../shell/unsaved-report.service';
import { ReportTemplateHandoffService } from '../report-template-handoff.service';
import { TemplateEditorComponent } from '../template-editor/template-editor.component';
import { TemplateNameDialogComponent, TemplateNameDialogData } from '../template-name-dialog/template-name-dialog.component';
import {
  CAMBRIDGE_TEMPLATE_DEFAULTS,
  TEDDY_EDDIE_TEMPLATE_DEFAULTS,
  TEMPLATE_DOMAIN_DEFAULTS,
  YEAR_TEMPLATE_DEFAULTS,
} from '../template-domain';
import { TemplatesResult, TemplatesService } from '../templates.service';
import { TemplateListComponent, UNSAVED_TEMPLATE_COPY } from './template-list.component';

describe('TemplateListComponent', () => {
  const template = (id: string, name = `Template ${id}`, course: string | null = null): ReportTemplate => ({
    id,
    kind: 'semester',
    name,
    fields: { ...TEMPLATE_DOMAIN_DEFAULTS, course },
    createdAt: null,
  });

  let templates: WritableSignal<readonly AnyTemplate[]>;
  let service: {
    templates: WritableSignal<readonly AnyTemplate[]>;
    hasFreshTemplates: jasmine.Spy;
    load: jasmine.Spy;
    remove: jasmine.Spy;
    update: jasmine.Spy;
    save: jasmine.Spy;
  };
  let unsaved: { register: jasmine.Spy; clear: jasmine.Spy; confirmLeave: jasmine.Spy };
  let isDesktop: WritableSignal<boolean>;
  let snackbar: jasmine.SpyObj<SnackbarService>;
  let dialog: { open: jasmine.Spy };
  let router: { navigateByUrl: jasmine.Spy };
  let fixture: ComponentFixture<TemplateListComponent>;

  const element = (): HTMLElement => fixture.nativeElement;
  const text = (): string => element().textContent ?? '';
  const names = (): string[] =>
    Array.from<HTMLElement>(element().querySelectorAll('.item .name')).map((name: HTMLElement) =>
      name.textContent!.trim(),
    );
  const items = (): HTMLButtonElement[] => Array.from(element().querySelectorAll('button.item'));
  const editor = (): TemplateEditorComponent | null => {
    const debug = fixture.debugElement.query((node) => node.componentInstance instanceof TemplateEditorComponent);

    return debug ? (debug.componentInstance as TemplateEditorComponent) : null;
  };
  const editorTitle = (): string | undefined => element().querySelector('app-template-editor .title')?.textContent?.trim();
  const button = (selector: string): HTMLButtonElement => element().querySelector(selector)!;

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const render = async (): Promise<void> => {
    fixture = TestBed.createComponent(TemplateListComponent);
    fixture.detectChanges();
    await settle();
  };

  const searchFor = async (query: string): Promise<void> => {
    const input: HTMLInputElement = element().querySelector('.search-input')!;
    input.value = query;
    input.dispatchEvent(new Event('input'));
    await settle();
  };

  beforeEach(() => {
    templates = signal<readonly AnyTemplate[]>([
      template('a', 'Klasa 5 semestr', 'Angielski ogólny'),
      template('b', 'Zajęcia łączone'),
    ]);
    service = {
      templates,
      hasFreshTemplates: jasmine.createSpy('hasFreshTemplates').and.returnValue(false),
      load: jasmine.createSpy('load').and.callFake(async () => ({ ok: true, value: templates() })),
      remove: jasmine.createSpy('remove').and.callFake(async (id: string) => {
        templates.set(templates().filter((item: AnyTemplate) => item.id !== id));

        return { ok: true, value: undefined };
      }),
      update: jasmine.createSpy('update'),
      save: jasmine.createSpy('save'),
    };
    unsaved = {
      register: jasmine.createSpy('register'),
      clear: jasmine.createSpy('clear'),
      confirmLeave: jasmine.createSpy('confirmLeave').and.resolveTo(true),
    };
    isDesktop = signal(true);
    snackbar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);
    dialog = { open: jasmine.createSpy('open').and.returnValue({ afterClosed: () => of(true) }) };
    router = { navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true) };

    TestBed.configureTestingModule({
      imports: [TemplateListComponent],
      providers: [
        ...translateTestingProviders,
        provideNativeDateAdapter(),
        ...animationsDisabledTestingProviders,
        { provide: TemplatesService, useValue: service },
        { provide: UnsavedReportService, useValue: unsaved },
        { provide: LayoutService, useValue: { isDesktop, isPhone: signal(false) } },
        { provide: SnackbarService, useValue: snackbar },
        { provide: MatDialog, useValue: dialog },
        { provide: Router, useValue: router },
      ],
    });
  });

  it('lists the saved templates with their count', async () => {
    await render();

    expect(service.load).toHaveBeenCalledTimes(1);
    expect(names()).toEqual(['Klasa 5 semestr', 'Zajęcia łączone']);
    expect(element().querySelector('.count')?.textContent?.trim()).toBe('2');
    expect(element().querySelector('.details')?.textContent).toContain('Angielski ogólny');
  });

  it('does not read again when the list is already loaded', async () => {
    service.hasFreshTemplates.and.returnValue(true);

    await render();

    expect(service.load).not.toHaveBeenCalled();
    expect(names().length).toBe(2);
  });

  it('says it is loading until the list arrives', async () => {
    let finish!: (result: TemplatesResult<readonly AnyTemplate[]>) => void;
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

  it('says where to save the first template when there are none', async () => {
    templates.set([]);

    await render();

    expect(text()).toContain('templates.listEmpty');
    expect(editor()).toBeNull();
  });

  it('explains a failed load and recovers on retry', async () => {
    service.load.and.resolveTo({ ok: false, failure: 'offline' });

    await render();

    expect(text()).toContain('templates.errors.offline');
    expect(names()).toEqual([]);

    service.load.and.resolveTo({ ok: true, value: templates() });
    button('.failure button').click();
    await settle();

    expect(text()).not.toContain('templates.errors.offline');
    expect(names().length).toBe(2);
  });

  describe('search', () => {
    it('ignores case and Polish diacritics, and matches the course', async () => {
      await render();

      await searchFor('LACZONE');
      expect(names()).toEqual(['Zajęcia łączone']);

      await searchFor('ogolny');
      expect(names()).toEqual(['Klasa 5 semestr']);
    });

    it('says so when nothing matches', async () => {
      await render();

      await searchFor('cambridge');

      expect(names()).toEqual([]);
      expect(text()).toContain('templates.noMatches');
    });
  });

  describe('report kinds', () => {
    const yearTemplate: AnyTemplate = {
      id: 'year|klasa 6',
      kind: 'year',
      name: 'Klasa 6 całoroczny',
      fields: { ...YEAR_TEMPLATE_DEFAULTS, course: 'Konwersacje', date: '2026-06-20' },
      createdAt: null,
    };
    const teddyTemplate: AnyTemplate = {
      id: 'teddyEddie|maluchy',
      kind: 'teddyEddie',
      name: 'Maluchy',
      fields: { ...TEDDY_EDDIE_TEMPLATE_DEFAULTS, age: '5 lat' },
      createdAt: null,
    };
    const cambridgeTemplate: AnyTemplate = {
      id: 'cambridge|klasa 7',
      kind: 'cambridge',
      name: 'Klasa 7 egzamin',
      fields: { ...CAMBRIDGE_TEMPLATE_DEFAULTS, course: 'Angielski ogólny' },
      createdAt: null,
    };

    const chip = (kind: string): HTMLInputElement => element().querySelector(`.kind-filter input[value="${kind}"]`)!;
    const chooseKind = async (kind: string): Promise<void> => {
      chip(kind).click();
      await settle();
    };
    const cardText = (name: string): string =>
      items()
        .find((item: HTMLButtonElement) => item.querySelector('.name')?.textContent?.trim() === name)!
        .querySelector('.details')!.textContent!;

    beforeEach(() => {
      templates.set([...templates(), yearTemplate, teddyTemplate, cambridgeTemplate]);
    });

    it('lists every kind, each card labelled with its type', async () => {
      await render();

      expect(names().length).toBe(5);
      expect(element().querySelector('.count')?.textContent?.trim()).toBe('5');
      expect(cardText('Klasa 5 semestr')).toContain('templates.kinds.semester');
      expect(cardText('Klasa 6 całoroczny')).toContain('templates.kinds.year');
      expect(cardText('Maluchy')).toContain('templates.kinds.teddyEddie');
      expect(cardText('Klasa 7 egzamin')).toContain('templates.kinds.cambridge');
    });

    it("shows each kind's details: period and course, course, age", async () => {
      await render();

      expect(cardText('Klasa 5 semestr')).toContain('firstTrimesterReport');
      expect(cardText('Klasa 5 semestr')).toContain('Angielski ogólny');
      expect(cardText('Klasa 6 całoroczny')).toContain('Konwersacje');
      expect(cardText('Klasa 6 całoroczny')).toContain(new Date(2026, 5, 20).toLocaleDateString('pl-PL'));
      expect(cardText('Klasa 6 całoroczny')).not.toContain('firstTrimesterReport');
      expect(cardText('Maluchy')).toContain('5 lat');
    });

    it('offers "all" and the four kinds as chips, "all" chosen', async () => {
      await render();

      const values: string[] = Array.from<HTMLInputElement>(element().querySelectorAll('.kind-filter input')).map(
        (input: HTMLInputElement) => input.value,
      );

      expect(values).toEqual(['all', 'semester', 'year', 'cambridge', 'teddyEddie']);
      expect(chip('all').checked).toBeTrue();
    });

    it('narrows the list to the chosen kind, together with the search', async () => {
      await render();

      await chooseKind('year');
      expect(names()).toEqual(['Klasa 6 całoroczny']);

      await chooseKind('all');
      await searchFor('klasa');
      expect(names()).toEqual(['Klasa 5 semestr', 'Klasa 6 całoroczny', 'Klasa 7 egzamin']);

      await chooseKind('cambridge');
      expect(names()).toEqual(['Klasa 7 egzamin']);

      await searchFor('maluchy');
      expect(names()).toEqual([]);
      expect(text()).toContain('templates.noMatches');
    });

    it('says when there is no template of the chosen kind yet', async () => {
      templates.set(templates().filter((item: AnyTemplate) => item.kind !== 'teddyEddie'));
      await render();

      await chooseKind('teddyEddie');

      expect(names()).toEqual([]);
      expect(text()).toContain('templates.noneOfKind');
    });

    it('opens a template of another kind in the editor', async () => {
      await render();

      items()
        .find((item: HTMLButtonElement) => item.textContent?.includes('Maluchy'))!
        .click();
      await settle();

      expect(editorTitle()).toBe('Maluchy');
      expect(element().querySelector('app-template-editor app-select[formcontrolname="age"]')).not.toBeNull();
    });

    it('duplicates a template with its kind', async () => {
      service.save.and.resolveTo({ ok: true, value: { ...yearTemplate, id: 'year|kopia', name: 'Kopia' } });
      await render();
      items()
        .find((item: HTMLButtonElement) => item.textContent?.includes('Klasa 6 całoroczny'))!
        .click();
      await settle();

      button('app-template-editor .duplicate').click();
      await settle();
      const data = dialog.open.calls.mostRecent().args[1].data as TemplateNameDialogData;
      expect(data.leadKey).toBe('templates.saveDialog.lead.year');
      await data.save('Kopia');

      expect(service.save).toHaveBeenCalledOnceWith({ kind: 'year', name: 'Kopia', fields: yearTemplate.fields });
    });

    it('hands a template to the report of its kind', async () => {
      await render();
      items()
        .find((item: HTMLButtonElement) => item.textContent?.includes('Klasa 7 egzamin'))!
        .click();
      await settle();

      button('app-template-editor .use button').click();
      await settle();

      const handoff: ReportTemplateHandoffService = TestBed.inject(ReportTemplateHandoffService);
      expect(handoff.templateId()).toBe('cambridge|klasa 7');
      expect(handoff.kind()).toBe('cambridge');
    });
  });

  describe('unsaved-changes prompt', () => {
    it('registers the editor form with the template wording, and clears it on destroy', async () => {
      await render();

      expect(unsaved.register).toHaveBeenCalledOnceWith(jasmine.any(Function), UNSAVED_TEMPLATE_COPY);

      const source: ReportFormSource = unsaved.register.calls.mostRecent().args[0];
      expect(source()).toBe(editor()!.form as AbstractControl);

      fixture.destroy();

      expect(unsaved.clear).toHaveBeenCalledTimes(1);
    });

    it('asks before switching to another template, and stays on a "stay"', async () => {
      await render();

      unsaved.confirmLeave.and.resolveTo(false);
      items()[1].click();
      await settle();

      expect(unsaved.confirmLeave).toHaveBeenCalledTimes(1);
      expect(editorTitle()).toBe('Klasa 5 semestr');

      unsaved.confirmLeave.and.resolveTo(true);
      items()[1].click();
      await settle();

      expect(editorTitle()).toBe('Zajęcia łączone');
      expect(items()[1].getAttribute('aria-current')).toBe('true');
    });

    it('does not ask when the chosen template is already open', async () => {
      await render();

      items()[0].click();
      await settle();

      expect(unsaved.confirmLeave).not.toHaveBeenCalled();
    });

    it('tags the edited template in the list while it differs from the saved one', async () => {
      await render();

      expect(element().querySelector('.item .unsaved-tag')).toBeNull();

      editor()!.form.controls.course.setValue('Konwersacje');
      await settle();

      expect(items()[0].querySelector('.unsaved-tag')).not.toBeNull();
      expect(items()[1].querySelector('.unsaved-tag')).toBeNull();
    });
  });

  describe('layout', () => {
    it('opens the first template beside the list from 1024 px, without a back arrow', async () => {
      await render();

      expect(names().length).toBe(2);
      expect(editorTitle()).toBe('Klasa 5 semestr');
      expect(element().querySelector('app-template-editor .back')).toBeNull();
    });

    it('below 1024 px shows the list until a template is chosen, then the editor with a back arrow', async () => {
      isDesktop.set(false);
      await render();

      expect(editor()).toBeNull();

      items()[1].click();
      await settle();

      expect(editorTitle()).toBe('Zajęcia łączone');
      expect(element().querySelector('.template-list--editing')).not.toBeNull();

      button('app-template-editor .back').click();
      await settle();

      expect(unsaved.confirmLeave).toHaveBeenCalledTimes(2);
      expect(editor()).toBeNull();
    });

    it('below 1024 px keeps the editor when the back arrow is answered with "stay"', async () => {
      isDesktop.set(false);
      await render();
      items()[0].click();
      await settle();

      unsaved.confirmLeave.and.resolveTo(false);
      button('app-template-editor .back').click();
      await settle();

      expect(editorTitle()).toBe('Klasa 5 semestr');
    });
  });

  describe('delete', () => {
    it('deletes the open template after the teacher confirms, and opens the next one', async () => {
      await render();

      button('app-template-editor .delete').click();
      await settle();

      const { data } = dialog.open.calls.mostRecent().args[1];
      expect(data.messageKey).toBe('templates.confirmDelete.message');
      expect(data.messageParams).toEqual({ name: 'Klasa 5 semestr' });
      expect(service.remove).toHaveBeenCalledOnceWith('a');
      expect(snackbar.show).toHaveBeenCalledOnceWith({ type: 'success', title: 'templates.deleted' });
      expect(editorTitle()).toBe('Zajęcia łączone');
    });

    it('deletes nothing on cancel or Escape', async () => {
      await render();

      for (const answer of [false, undefined]) {
        dialog.open.and.returnValue({ afterClosed: () => of(answer) });
        button('app-template-editor .delete').click();
        await settle();
      }

      expect(dialog.open).toHaveBeenCalledTimes(2);
      expect(service.remove).not.toHaveBeenCalled();
    });

    it('disables the editor while a delete is in flight, then reports a failure', async () => {
      let finish!: (result: TemplatesResult<void>) => void;
      service.remove.and.returnValue(new Promise((resolve) => (finish = resolve)));

      await render();
      button('app-template-editor .delete').click();
      await settle();

      expect(button('app-template-editor .delete').disabled).toBeTrue();

      finish({ ok: false, failure: 'permission-denied' });
      await settle();

      expect(button('app-template-editor .delete').disabled).toBeFalse();
      expect(snackbar.show).toHaveBeenCalledOnceWith({
        type: 'error',
        title: 'snackbar.noTemplatesAccess.title',
        description: 'snackbar.noTemplatesAccess.description',
      });
      expect(names().length).toBe(2);
    });
  });

  it('stays on a renamed template after the editor saves it', async () => {
    service.update.and.callFake(async () => {
      const renamed: ReportTemplate = template('b2', 'Zajęcia wieczorne');
      templates.set([templates()[0], renamed]);

      return { ok: true, value: renamed };
    });
    await render();
    items()[1].click();
    await settle();

    editor()!.form.controls.name.setValue('Zajęcia wieczorne');
    await settle();
    element().querySelector('app-template-editor form')!.dispatchEvent(new Event('submit'));
    await settle();

    expect(editorTitle()).toBe('Zajęcia wieczorne');
  });

  describe('duplicate', () => {
    const nameDialog = (): TemplateNameDialogData => {
      const call = dialog.open.calls.mostRecent();

      expect(call.args[0]).toBe(TemplateNameDialogComponent);

      return call.args[1].data as TemplateNameDialogData;
    };

    beforeEach(() => {
      const translate: TranslateService = TestBed.inject(TranslateService);
      translate.setTranslation('pl', { templates: { copyName: '{{name}} (kopia)' } });
      translate.use('pl');
    });

    it('asks for a name prefilled with "(kopia)", saves the saved fields under it and opens the copy', async () => {
      const copy: ReportTemplate = template('c', 'Klasa 5 (wieczór)', 'Angielski ogólny');
      service.save.and.callFake(async () => {
        templates.set([...templates(), copy]);

        return { ok: true, value: copy };
      });
      await render();

      // An unsaved edit is not what gets copied.
      editor()!.form.controls.course.setValue('Konwersacje');
      await settle();
      button('app-template-editor .duplicate').click();
      await settle();

      expect(unsaved.confirmLeave).toHaveBeenCalledTimes(1);

      const data: TemplateNameDialogData = nameDialog();
      expect(data.initialName).toBe('Klasa 5 semestr (kopia)');
      expect(data.titleKey).toBe('templates.duplicateDialog.title');
      expect(data.leadKey).toBe('templates.saveDialog.lead.semester');

      expect(await data.save('Klasa 5 (wieczór)')).toBeNull();
      await settle();

      expect(service.save).toHaveBeenCalledOnceWith({
        kind: 'semester',
        name: 'Klasa 5 (wieczór)',
        fields: { ...TEMPLATE_DOMAIN_DEFAULTS, course: 'Angielski ogólny' },
      });
      expect(editorTitle()).toBe('Klasa 5 (wieczór)');
      expect(snackbar.show).toHaveBeenCalledOnceWith({ type: 'success', title: 'templates.duplicated' });
    });

    it('shortens a long name so the suggestion keeps its suffix within 60 characters', async () => {
      templates.set([template('long', 'x'.repeat(58))]);
      await render();

      button('app-template-editor .duplicate').click();
      await settle();

      const initialName: string = nameDialog().initialName!;
      expect(initialName.length).toBe(60);
      expect(initialName.endsWith(' (kopia)')).toBeTrue();
    });

    it('keeps the dialog open with the reason when the name is refused', async () => {
      service.save.and.resolveTo({ ok: false, failure: 'name-taken' });
      await render();

      button('app-template-editor .duplicate').click();
      await settle();

      expect(await nameDialog().save('Zajęcia łączone')).toBe('templates.errors.nameTaken');
      expect(editorTitle()).toBe('Klasa 5 semestr');
    });

    it('opens no dialog when the teacher stays with unsaved changes', async () => {
      unsaved.confirmLeave.and.resolveTo(false);
      await render();

      button('app-template-editor .duplicate').click();
      await settle();

      expect(dialog.open).not.toHaveBeenCalled();
    });
  });

  describe('use in a new report', () => {
    it('hands the template to the semester report and goes to the reports', async () => {
      await render();

      button('app-template-editor .use button').click();
      await settle();

      expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/');
      expect(TestBed.inject(ReportTemplateHandoffService).templateId()).toBe('a');
      expect(TestBed.inject(ReportTemplateHandoffService).kind()).toBe('semester');
    });

    it('leaves nothing waiting when the teacher stays on the page', async () => {
      router.navigateByUrl.and.resolveTo(false);
      await render();

      button('app-template-editor .use button').click();
      await settle();

      expect(TestBed.inject(ReportTemplateHandoffService).templateId()).toBeNull();
    });
  });
});
