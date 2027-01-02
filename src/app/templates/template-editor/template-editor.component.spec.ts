import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { SnackbarService } from '../../shared/services/snackbar.service';
import {
  ReportTemplate as AnyTemplate,
  ReportTemplateDraft,
  ReportTemplateDraftOf,
  ReportTemplateFields,
  ReportTemplateOf,
} from '../../model/report-template.interface';
import { MATERIAL_ALL, MATERIAL_FIRST_HALF, MATERIAL_OWN_TEXT } from '../../helper/report-choices/report-material-choice';
import { ReportType } from '../../shared/enum/report-type.enum';
import { translateTestingProviders } from '../../shared/testing/translate-testing';
import { animationsDisabledTestingProviders } from '../../shared/testing/animations-testing';
import {
  CAMBRIDGE_TEMPLATE_DEFAULTS,
  CAMBRIDGE_TEMPLATE_DOMAIN,
  PER_STUDENT_FIELDS,
  STUDENT_IDENTITY_FIELDS,
  TEDDY_EDDIE_TEMPLATE_DEFAULTS,
  TEDDY_EDDIE_TEMPLATE_DOMAIN,
  TEMPLATE_DOMAIN,
  TEMPLATE_DOMAIN_DEFAULTS,
  YEAR_TEMPLATE_DEFAULTS,
  YEAR_TEMPLATE_DOMAIN,
} from '../template-domain';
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
  let snackbar: jasmine.SpyObj<SnackbarService>;
  let fixture: ComponentFixture<TemplateEditorComponent>;
  let component: TemplateEditorComponent;
  let savedEvents: ReportTemplate[];

  const element = (): HTMLElement => fixture.nativeElement;
  const button = (selector: string): HTMLButtonElement => element().querySelector(`${selector} button`)!;
  const card = (value: string): HTMLInputElement =>
    element().querySelector(`app-choice-cards input[value="${value}"]`)!;

  const render = async (source: AnyTemplate): Promise<void> => {
    fixture = TestBed.createComponent(TemplateEditorComponent);
    component = fixture.componentInstance;
    savedEvents = [];
    component.saved.subscribe((saved: AnyTemplate) => savedEvents.push(saved as ReportTemplate));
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
          async (id: string, draft: ReportTemplateDraft): Promise<TemplatesResult<AnyTemplate>> => ({
            ok: true,
            value: { id: draft.name.toLowerCase(), ...draft, createdAt: null } as AnyTemplate,
          }),
        ),
    };
    snackbar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);

    TestBed.configureTestingModule({
      imports: [TemplateEditorComponent],
      providers: [
        ...translateTestingProviders,
        provideNativeDateAdapter(),
        ...animationsDisabledTestingProviders,
        { provide: TemplatesService, useValue: service },
        { provide: SnackbarService, useValue: snackbar },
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
    expect(snackbar.show).toHaveBeenCalledOnceWith({ type: 'success', title: 'templates.editor.updated' });
    expect(component.form.dirty).toBeFalse();
  });

  it('shows a refused name under the name field until the name changes', async () => {
    service.update.and.resolveTo({ ok: false, failure: 'name-taken' });
    await render(template());

    component.form.controls.name.setValue('Klasa 6');
    await settle();
    await save();

    expect(element().querySelector('.name-error')?.textContent).toContain('templates.errors.nameTaken');
    expect(snackbar.show).not.toHaveBeenCalled();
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

    expect(snackbar.show).toHaveBeenCalledOnceWith({
      type: 'warning',
      title: 'snackbar.templateGone.title',
      description: 'snackbar.templateGone.description',
    });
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

  describe('a year-end template', () => {
    const yearTemplate = (overrides: Partial<AnyTemplate['fields']> = {}): AnyTemplate => ({
      id: 'year|klasa 6',
      kind: 'year',
      name: 'Klasa 6',
      fields: {
        ...YEAR_TEMPLATE_DEFAULTS,
        date: '2026-06-20',
        course: 'Angielski ogólny',
        teachers: ['Anna Nowak'],
        signature: 'Anna Nowak',
        ...overrides,
      } as typeof YEAR_TEMPLATE_DEFAULTS,
      createdAt: null,
    });

    it('shows the book and material cards, without the period or the exam checkbox', async () => {
      await render(yearTemplate({ halfMaterialCompleted: true }));

      expect(element().querySelector('app-segment')).toBeNull();
      expect(element().querySelector('mat-checkbox')).toBeNull();
      expect(card('list')).not.toBeNull();
      expect(card(MATERIAL_ALL).checked).toBeTrue();
      expect(element().querySelector('app-textarea[formcontrolname="realizedMaterial"]')).toBeNull();
      expect(component.form.dirty).toBeFalse();
    });

    it('shows the material text only with the own-text card, as the year-end form does', async () => {
      await render(yearTemplate({ realizedMaterial: 'Unit 1-5' }));

      expect(card(MATERIAL_OWN_TEXT).checked).toBeTrue();
      expect(element().querySelector('app-textarea[formcontrolname="realizedMaterial"]')).not.toBeNull();
    });

    it('writes a material card into the two flags as the year-end form does, and saves its own domain', async () => {
      await render(yearTemplate());

      card(MATERIAL_FIRST_HALF).click();
      await settle();

      expect(component.form.dirty).toBeTrue();

      const draft = (await save()) as unknown as ReportTemplateDraftOf<'year'>;

      expect(service.update.calls.mostRecent().args[0]).toBe('year|klasa 6');
      expect(draft.kind).toBe('year');
      expect(draft.fields.allMaterialCompleted).toBeTrue();
      expect(draft.fields.halfMaterialCompleted).toBeFalse();
      expect(Object.keys(draft.fields).sort()).toEqual([...YEAR_TEMPLATE_DOMAIN].sort());
    });

    it('marks the form pristine again when the material card goes back', async () => {
      await render(yearTemplate({ halfMaterialCompleted: true }));

      card(MATERIAL_FIRST_HALF).click();
      await settle();
      card(MATERIAL_ALL).click();
      await settle();

      expect(component.form.dirty).toBeFalse();
    });
  });

  describe('a Teddy Eddie template', () => {
    const teddyTemplate: AnyTemplate = {
      id: 'teddyEddie|maluchy',
      kind: 'teddyEddie',
      name: 'Maluchy',
      fields: { ...TEDDY_EDDIE_TEMPLATE_DEFAULTS, date: '2026-06-20', age: '5 lat' },
      createdAt: null,
    };

    it('shows only the date and the age', async () => {
      await render(teddyTemplate);

      expect(component.form.getRawValue().age).toBe('5 lat');
      expect(element().querySelector('app-select[formcontrolname="age"]')).not.toBeNull();
      expect(element().querySelector('[formcontrolname="course"]')).toBeNull();
      expect(element().querySelector('[formcontrolname="teachers"]')).toBeNull();
      expect(element().querySelector('[formcontrolname="signature"]')).toBeNull();
      expect(element().querySelector('app-choice-cards')).toBeNull();
      expect(component.form.dirty).toBeFalse();
    });

    it('saves the date and the age only', async () => {
      await render(teddyTemplate);

      component.form.controls.age.setValue('6 lat');
      await settle();
      const draft = (await save()) as unknown as ReportTemplateDraftOf<'teddyEddie'>;

      expect(draft).toEqual({ kind: 'teddyEddie', name: 'Maluchy', fields: { date: '2026-06-20', age: '6 lat' } });
      expect(Object.keys(draft.fields).sort()).toEqual([...TEDDY_EDDIE_TEMPLATE_DOMAIN].sort());
    });
  });

  describe('a Cambridge template', () => {
    const cambridgeTemplate: AnyTemplate = {
      id: 'cambridge|klasa 7',
      kind: 'cambridge',
      name: 'Klasa 7',
      fields: { ...CAMBRIDGE_TEMPLATE_DEFAULTS, course: 'Angielski ogólny', typeOfExam: 'Cambridge A2 Key for Schools' },
      createdAt: null,
    };

    it('shows the exam type as chips, without book cards', async () => {
      await render(cambridgeTemplate);

      expect(element().querySelector('app-chips[formcontrolname="typeOfExam"]')).not.toBeNull();
      expect(element().querySelector('app-choice-cards')).toBeNull();
      expect(element().querySelector('app-segment')).toBeNull();
      expect(component.form.dirty).toBeFalse();
    });

    it('saves its own domain, the exam type included', async () => {
      await render(cambridgeTemplate);

      component.form.controls.typeOfExam.setValue('Cambridge B1 Preliminary for Schools');
      await settle();
      const draft = (await save()) as unknown as ReportTemplateDraftOf<'cambridge'>;

      expect(draft.kind).toBe('cambridge');
      expect(draft.fields.typeOfExam).toBe('Cambridge B1 Preliminary for Schools');
      expect(Object.keys(draft.fields).sort()).toEqual([...CAMBRIDGE_TEMPLATE_DOMAIN].sort());
    });
  });

  it('switches its controls when the next template is of another kind', async () => {
    await render(template());

    fixture.componentRef.setInput('template', {
      id: 'teddyEddie|maluchy',
      kind: 'teddyEddie',
      name: 'Maluchy',
      fields: { ...TEDDY_EDDIE_TEMPLATE_DEFAULTS, age: '4 lata' },
      createdAt: null,
    } satisfies AnyTemplate);
    await settle();

    expect(element().querySelector('app-select[formcontrolname="age"]')).not.toBeNull();
    expect(element().querySelector('app-segment')).toBeNull();
    expect(component.form.dirty).toBeFalse();
    expect(component.changed()).toBeFalse();
  });
});
