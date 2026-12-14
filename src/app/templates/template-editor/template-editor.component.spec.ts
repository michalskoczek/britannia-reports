import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS, provideNativeDateAdapter } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ReportTemplateDraftOf, ReportTemplateFields, ReportTemplateOf } from '../../model/report-template.interface';
import { ReportType } from '../../shared/enum/report-type.enum';
import { translateTestingProviders } from '../../shared/testing/translate-testing';
import { PER_STUDENT_FIELDS, STUDENT_IDENTITY_FIELDS, TEMPLATE_DOMAIN, TEMPLATE_DOMAIN_DEFAULTS } from '../template-domain';
import { TemplatesResult, TemplatesService } from '../templates.service';
import { TemplateEditorComponent } from './template-editor.component';

type ReportTemplate = ReportTemplateOf<'semester'>;
type SemesterDraft = ReportTemplateDraftOf<'semester'>;

describe('TemplateEditorComponent', () => {
  const fields = (overrides: Partial<ReportTemplateFields> = {}): ReportTemplateFields => ({
    ...TEMPLATE_DOMAIN_DEFAULTS,
    reportType: ReportType.SEMESTER,
    date: '2026-06-15',
    teachers: ['Anna Nowak'],
    course: 'Angielski ogólny',
    realizedMaterial: 'Unit 1-5',
    signature: 'Anna Nowak',
    ...overrides,
  });

  const template = (overrides: Partial<ReportTemplateFields> = {}, name = 'Klasa 5'): ReportTemplate => ({
    id: name.toLowerCase(),
    kind: 'semester',
    name,
    fields: fields(overrides),
    createdAt: null,
  });

  let service: { update: jasmine.Spy };
  let snackBar: { open: jasmine.Spy };
  let fixture: ComponentFixture<TemplateEditorComponent>;
  let component: TemplateEditorComponent;
  let savedEvents: ReportTemplate[];

  const element = (): HTMLElement => fixture.nativeElement;
  const button = (selector: string): HTMLButtonElement => element().querySelector(`${selector} button`)!;
  const card = (value: string): HTMLInputElement =>
    element().querySelector(`app-choice-cards input[value="${value}"]`)!;

  const render = async (source: ReportTemplate): Promise<void> => {
    fixture = TestBed.createComponent(TemplateEditorComponent);
    component = fixture.componentInstance;
    savedEvents = [];
    component.saved.subscribe((saved: ReportTemplate) => savedEvents.push(saved));
    fixture.componentRef.setInput('template', source);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const save = async (): Promise<SemesterDraft> => {
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();

    return service.update.calls.mostRecent().args[1];
  };

  beforeEach(() => {
    service = {
      update: jasmine
        .createSpy('update')
        .and.callFake(
          async (id: string, draft: SemesterDraft): Promise<TemplatesResult<ReportTemplate>> => ({
            ok: true,
            value: { id: draft.name.toLowerCase(), kind: 'semester', name: draft.name, fields: draft.fields, createdAt: null },
          }),
        ),
    };
    snackBar = { open: jasmine.createSpy('open') };

    TestBed.configureTestingModule({
      imports: [TemplateEditorComponent],
      providers: [
        ...translateTestingProviders,
        provideNativeDateAdapter(),
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: TemplatesService, useValue: service },
        { provide: MatSnackBar, useValue: snackBar },
      ],
    });
  });

  it('loads the stored values, the date as a local date, and starts unchanged', async () => {
    await render(template());

    const value = component.form.getRawValue();
    expect(value.name).toBe('Klasa 5');
    expect(value.course).toBe('Angielski ogólny');
    expect(value.teachers).toEqual(['Anna Nowak']);
    expect(value.realizedMaterial).toBe('Unit 1-5');
    expect(value.date).toEqual(new Date(2026, 5, 15));
    expect(component.form.dirty).toBeFalse();
    expect(component.changed()).toBeFalse();
    expect(element().textContent).toContain('templates.editor.privacyNote');
  });

  it('marks the form dirty while it differs from the saved template, and pristine when it is back', async () => {
    await render(template());

    component.form.controls.realizedMaterial.setValue('Unit 6');
    await settle();

    expect(component.form.dirty).toBeTrue();
    expect(element().textContent).toContain('templates.unsavedTag');
    expect(button('.save').disabled).toBeFalse();

    component.form.controls.realizedMaterial.setValue('Unit 1-5');
    await settle();

    expect(component.form.dirty).toBeFalse();
    expect(element().textContent).not.toContain('templates.unsavedTag');
    expect(button('.save').disabled).toBeTrue();
  });

  it('counts an emptied text field or chip row as no change against a stored null', async () => {
    await render(template({ realizedMaterial: null, teachers: null }));

    component.form.controls.realizedMaterial.setValue('');
    component.form.controls.teachers.setValue([]);
    await settle();

    expect(component.form.dirty).toBeFalse();
  });

  it('keeps Save and Discard disabled while nothing changed', async () => {
    await render(template());

    expect(button('.save').disabled).toBeTrue();
    expect(button('.discard').disabled).toBeTrue();
  });

  it('discards back to the saved values', async () => {
    await render(template());

    component.form.controls.course.setValue('Konwersacje');
    component.form.controls.name.setValue('Inna nazwa');
    await settle();
    button('.discard').click();
    await settle();

    expect(component.form.getRawValue().course).toBe('Angielski ogólny');
    expect(component.form.getRawValue().name).toBe('Klasa 5');
    expect(component.form.dirty).toBeFalse();
    expect(service.update).not.toHaveBeenCalled();
  });

  it('saves the fields in stored shape, keyed by the template domain only', async () => {
    await render(template());

    component.form.controls.realizedMaterial.setValue('Unit 6');
    await settle();
    const draft: SemesterDraft = await save();

    expect(service.update).toHaveBeenCalledTimes(1);
    expect(service.update.calls.mostRecent().args[0]).toBe('klasa 5');
    expect(draft).toEqual({ kind: 'semester', name: 'Klasa 5', fields: fields({ realizedMaterial: 'Unit 6' }) });
    expect(Object.keys(draft.fields).sort()).toEqual([...TEMPLATE_DOMAIN].sort());

    for (const field of [...STUDENT_IDENTITY_FIELDS, ...PER_STUDENT_FIELDS]) {
      expect(Object.keys(draft.fields)).not.toContain(field);
    }
  });

  it('round-trips the date and writes a changed one as YYYY-MM-DD', async () => {
    await render(template());

    component.form.controls.date.setValue(new Date(2027, 0, 9));
    await settle();

    expect((await save()).fields.date).toBe('2027-01-09');
  });

  it('confirms a save, reports it and starts again from the saved template', async () => {
    await render(template());

    component.form.controls.name.setValue('Klasa 5B');
    await settle();
    await save();

    expect(savedEvents.map((saved: ReportTemplate) => saved.name)).toEqual(['Klasa 5B']);
    expect(snackBar.open.calls.mostRecent().args[0]).toBe('templates.editor.updated');
    expect(component.form.dirty).toBeFalse();
  });

  it('shows a refused name under the name field until the name changes', async () => {
    service.update.and.resolveTo({ ok: false, failure: 'name-taken' });
    await render(template());

    component.form.controls.name.setValue('Klasa 6');
    await settle();
    await save();

    expect(element().querySelector('.name-error')?.textContent).toContain('templates.errors.nameTaken');
    expect(snackBar.open).not.toHaveBeenCalled();
    expect(savedEvents).toEqual([]);
    expect(component.form.dirty).toBeTrue();

    component.form.controls.name.setValue('Klasa 7');
    await settle();

    expect(element().querySelector('.name-error')).toBeNull();
  });

  it('does not save while the page is busy deleting the template', async () => {
    await render(template());
    fixture.componentRef.setInput('busy', true);

    component.form.controls.realizedMaterial.setValue('Unit 6');
    await settle();
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();

    expect(service.update).not.toHaveBeenCalled();
  });

  it('reports any other failure in a snackbar and keeps the changes', async () => {
    service.update.and.resolveTo({ ok: false, failure: 'not-found' });
    await render(template());

    component.form.controls.course.setValue('Konwersacje');
    await settle();
    await save();

    expect(snackBar.open.calls.mostRecent().args[0]).toBe('templates.errors.notFound');
    expect(component.form.getRawValue().course).toBe('Konwersacje');
    expect(component.form.dirty).toBeTrue();
  });

  describe('book cards', () => {
    it('show the stored choice and its title field', async () => {
      await render(template({ ownEducationMaterial: '2', ownTitleStudentBook: 'English Plus, OUP' }));

      expect(card('title').checked).toBeTrue();
      expect(element().querySelector('app-input-text[formcontrolname="ownTitleStudentBook"]')).not.toBeNull();
      expect(element().querySelector('app-select[formcontrolname="studentBookTitle"]')).toBeNull();
    });

    it('write "1" for the list card and clear the own title', async () => {
      await render(template({ ownEducationMaterial: '2', ownTitleStudentBook: 'English Plus, OUP' }));

      card('list').click();
      await settle();

      expect(component.form.getRawValue().ownEducationMaterial).toBe('1');
      expect(component.form.getRawValue().ownTitleStudentBook).toBeNull();
      expect(element().querySelector('app-select[formcontrolname="studentBookTitle"]')).not.toBeNull();
      expect(element().querySelector('app-input-text[formcontrolname="ownTitleStudentBook"]')).toBeNull();
      expect(component.form.dirty).toBeTrue();
    });

    it('write "2" for the title card and clear the list title', async () => {
      await render(template({ ownEducationMaterial: '1', studentBookTitle: 'Gold Experience' }));

      card('title').click();
      await settle();

      expect(component.form.getRawValue().ownEducationMaterial).toBe('2');
      expect(component.form.getRawValue().studentBookTitle).toBeNull();
    });

    it('write null for own materials and clear both titles', async () => {
      await render(template({ ownEducationMaterial: '1', studentBookTitle: 'Gold Experience' }));

      card('own').click();
      await settle();

      expect((await save()).fields).toEqual(
        jasmine.objectContaining({ ownEducationMaterial: null, studentBookTitle: null, ownTitleStudentBook: null }),
      );
    });

    for (const stored of [true, false]) {
      it(`keep a stored ${stored} verbatim when no card is picked`, async () => {
        await render(template({ ownEducationMaterial: stored }));

        component.form.controls.course.setValue('Konwersacje');
        await settle();

        expect((await save()).fields.ownEducationMaterial).toBe(stored);
      });
    }

    it('show the own-materials card for an older template that stored true', async () => {
      await render(template({ ownEducationMaterial: true }));

      expect(card('own').checked).toBeTrue();
    });
  });

  it('starts from the new template when the input changes, dropping unsaved edits', async () => {
    await render(template());

    component.form.controls.course.setValue('Konwersacje');
    await settle();
    fixture.componentRef.setInput('template', template({ course: 'Cambridge' }, 'Grupa B'));
    await settle();

    expect(component.form.getRawValue().course).toBe('Cambridge');
    expect(component.form.getRawValue().name).toBe('Grupa B');
    expect(component.form.dirty).toBeFalse();
  });
});
