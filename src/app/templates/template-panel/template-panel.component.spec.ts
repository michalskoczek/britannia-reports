import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { SnackbarMessage } from '../../shared/components/snackbar/snackbar-message';
import { SnackbarService } from '../../shared/services/snackbar.service';
import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { of } from 'rxjs';
import { SessionService } from '../../auth/session.service';
import { SessionState } from '../../model/auth.interface';
import {
  ReportTemplateFields,
  TeddyEddieTemplateFields,
  TemplateFieldsByKind,
  TemplateKind,
} from '../../model/report-template.interface';
import { SelectOptions } from '../../shared/components/form/select/select-options';
import { SelectComponent } from '../../shared/components/form/select/select.component';
import { translateTestingProviders } from '../../shared/testing/translate-testing';
import { ConfirmDialogComponent, ConfirmDialogData } from '../confirm-dialog/confirm-dialog.component';
import { ReportTemplateHandoffService } from '../report-template-handoff.service';
import { TEDDY_EDDIE_TEMPLATE_DEFAULTS, TEMPLATE_DOMAIN_DEFAULTS } from '../template-domain';
import { TemplateNameDialogComponent, TemplateNameDialogData } from '../template-name-dialog/template-name-dialog.component';
import { StoredTemplate, TemplatesGateway } from '../templates.gateway';
import { TemplatePanelComponent } from './template-panel.component';

/**
 * Driven against the real `TemplatesService` behind a fake `TemplatesGateway`.
 *
 * Faking the service instead would mean asserting the panel against a fake of the
 * very logic — "is this name taken", "is this template empty", "what would this
 * apply cost" — that decides what the panel does. The gateway is the seam that
 * exists to be faked, so the interesting decisions run for real here and only
 * Firebase is replaced.
 *
 * `MatDialog.open` is spied rather than rendered: `confirm-dialog.component.spec.ts`
 * owns the dialog's own behaviour, and what matters here is which questions the
 * panel asks and whether it acts only on a yes.
 */
describe('TemplatePanelComponent', () => {
  const UID = 'firebase-uid-anna';

  let sessionState: WritableSignal<SessionState>;
  let gateway: { list: jasmine.Spy; create: jasmine.Spy; remove: jasmine.Spy };
  let snackbar: jasmine.SpyObj<SnackbarService>;
  let dialogOpen: jasmine.Spy;
  let applied: TemplateFieldsByKind[TemplateKind][];
  let appliedNames: string[];
  let fixture: ComponentFixture<TemplatePanelComponent<TemplateKind>>;

  const fields = (overrides: Partial<ReportTemplateFields> = {}): ReportTemplateFields => ({
    ...TEMPLATE_DOMAIN_DEFAULTS,
    ...overrides,
  });

  const stored = (id: string, name: string, templateFields: ReportTemplateFields): StoredTemplate => ({
    id,
    data: { name, fields: templateFields },
  });

  const teddyFields = (overrides: Partial<TeddyEddieTemplateFields> = {}): TeddyEddieTemplateFields => ({
    ...TEDDY_EDDIE_TEMPLATE_DEFAULTS,
    ...overrides,
  });

  const storedOf = (
    kind: TemplateKind,
    id: string,
    name: string,
    templateFields: TemplateFieldsByKind[TemplateKind]
  ): StoredTemplate => ({
    id,
    data: { kind, name, fields: templateFields },
  });

  const firebaseError = (code: string): Error => Object.assign(new Error(code), { code });

  /** Escape and a backdrop click close with `undefined`; only `true` is a yes. */
  const dialogClosingWith = (result: boolean | undefined): MatDialogRef<ConfirmDialogComponent, boolean> =>
    ({ afterClosed: () => of(result) }) as unknown as MatDialogRef<ConfirmDialogComponent, boolean>;

  const render = async (
    currentFields: TemplateFieldsByKind[TemplateKind] = fields(),
    kind: TemplateKind = 'semester'
  ): Promise<void> => {
    fixture = TestBed.createComponent<TemplatePanelComponent<TemplateKind>>(TemplatePanelComponent);
    fixture.componentRef.setInput('kind', kind);
    fixture.componentRef.setInput('currentFields', currentFields);

    applied = [];
    appliedNames = [];
    fixture.componentInstance.apply.subscribe((payload: TemplateFieldsByKind[TemplateKind]) => applied.push(payload));
    fixture.componentInstance.appliedName.subscribe((name: string) => appliedNames.push(name));

    fixture.detectChanges();

    // The list load starts in `ngOnInit`; without settling it every assertion
    // below would see the loading state.
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const settle = async (): Promise<void> => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const select = (): SelectComponent | null =>
    fixture.debugElement.query(By.directive(SelectComponent))?.componentInstance ?? null;

  const listedNames = (): string[] =>
    ((select()?.itemList() ?? []) as SelectOptions<string>[]).map((option: SelectOptions<string>) => option.label);

  /** What the dropdown holds, through the outer control the panel owns. */
  const chosenId = (): string | null => (select()!.ngControl?.value ?? null) as string | null;

  /**
   * One choice, as `mat-select` performs it: the id is written back through the
   * `ControlValueAccessor` first, and only then does the picked option report
   * itself (`optionPicked`) — the picker spec's `pick` and for the same reason.
   */
  const choose = async (templateId: string): Promise<void> => {
    select()!.ngControl!.control!.setValue(templateId);
    select()!.optionPicked.emit(templateId);

    await settle();
  };

  /**
   * "Save as template", then the dialog's save with `name`. The dialog itself is
   * spied, not rendered (`template-name-dialog.component.spec.ts` owns it): what
   * matters here is what the save it is handed does and answers.
   */
  const saveAs = async (name: string): Promise<string | null> => {
    (fixture.nativeElement.querySelector('button.template-panel-save') as HTMLButtonElement).click();

    const call = dialogOpen.calls.mostRecent();

    expect(call.args[0]).toBe(TemplateNameDialogComponent);

    const answer: string | null = await (call.args[1].data as TemplateNameDialogData).save(name);

    await settle();

    return answer;
  };

  const text = (selector: string): string | null => {
    const element: HTMLElement | null = fixture.nativeElement.querySelector(selector);

    return element === null ? null : element.textContent!.trim();
  };

  const snackbarMessages = (): SnackbarMessage[] => snackbar.show.calls.allArgs().map(([message]) => message);

  const dialogData = (): ConfirmDialogData => dialogOpen.calls.mostRecent().args[1].data as ConfirmDialogData;

  beforeEach(async () => {
    sessionState = signal<SessionState>({
      status: 'authorized',
      uid: UID,
      email: 'anna.kowalska@britannia.pl',
      role: 'teacher',
    });

    gateway = {
      list: jasmine.createSpy('list').and.resolveTo([]),
      create: jasmine.createSpy('create').and.resolveTo(),
      remove: jasmine.createSpy('remove').and.resolveTo(),
    };

    snackbar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);

    await TestBed.configureTestingModule({
      imports: [TemplatePanelComponent],
      providers: [
        ...translateTestingProviders,
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        { provide: TemplatesGateway, useValue: gateway },
        { provide: SessionService, useValue: { state: sessionState } },
        { provide: SnackbarService, useValue: snackbar },
      ],
    }).compileComponents();

    dialogOpen = spyOn(TestBed.inject(MatDialog), 'open').and.returnValue(dialogClosingWith(true));
  });

  describe('the list', () => {
    it('explains an empty list instead of offering an empty dropdown', async () => {
      await render();

      expect(text('.template-panel-note')).toBe('templates.empty');
      expect(select()).toBeNull();
    });

    it('offers the teacher`s templates in the dropdown', async () => {
      gateway.list.and.resolveTo([
        stored('klasa 6', 'Klasa 6', fields({ course: 'B1' })),
        stored('klasa 5', 'Klasa 5', fields({ course: 'A2' })),
      ]);

      await render();

      expect(listedNames()).toEqual(['Klasa 5', 'Klasa 6']);
    });

    it('offers only the templates of its own report kind', async () => {
      gateway.list.and.resolveTo([
        stored('klasa 5', 'Klasa 5', fields({ course: 'A2' })),
        storedOf('teddyEddie', 'teddyEddie|maluchy', 'Maluchy', teddyFields({ age: '3' })),
        storedOf('year', 'year|klasa 5', 'Klasa 5', fields({ course: 'B1' })),
      ]);

      await render(teddyFields(), 'teddyEddie');

      expect(listedNames()).toEqual(['Maluchy']);
      expect(text('.template-panel-hint')).toBe('templates.fills.teddyEddie');
    });

    it('lists a semester template without a stored kind in the semester report only', async () => {
      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2' }))]);

      await render(teddyFields(), 'teddyEddie');

      expect(text('.template-panel-note')).toBe('templates.empty');
    });

    it('offers no delete: deleting a template lives on /templates', async () => {
      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2' }))]);

      await render();

      expect(fixture.nativeElement.textContent).not.toContain('templates.delete');
    });

    it('reports a failed load inline with a retry, not in a snackbar', async () => {
      spyOn(console, 'error');
      gateway.list.and.rejectWith(firebaseError('unavailable'));

      await render();

      // A snackbar disappears; the area it was explaining stays empty.
      expect(text('.template-panel-failure')).toContain('templates.errors.offline');
      expect(snackbar.show).not.toHaveBeenCalled();
    });

    it('loads the list again when the retry is pressed', async () => {
      spyOn(console, 'error');
      gateway.list.and.rejectWith(firebaseError('unavailable'));

      await render();

      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2' }))]);
      (fixture.nativeElement.querySelector('.template-panel-failure button') as HTMLButtonElement).click();
      await settle();

      expect(fixture.nativeElement.querySelector('.template-panel-failure')).toBeNull();
      expect(listedNames()).toEqual(['Klasa 5']);
    });
  });

  describe('save as template', () => {
    it('is an icon that opens the name dialog, named by its tooltip and aria-label', async () => {
      await render();

      const button: HTMLButtonElement = fixture.nativeElement.querySelector('button.template-panel-save');

      expect(button.getAttribute('aria-label')).toBe('templates.save');
      expect(fixture.debugElement.query(By.css('button.template-panel-save')).injector.get(MatTooltip).message).toBe(
        'templates.save',
      );
      expect(button.textContent!.trim()).toBe('bookmark_add');

      button.click();

      expect(dialogOpen).toHaveBeenCalledWith(TemplateNameDialogComponent, jasmine.anything());
    });

    it('never reaches the store with an unusable name, and tells the dialog why', async () => {
      await render();

      expect(await saveAs('   ')).toBe('templates.errors.nameRequired');
      expect(gateway.create).not.toHaveBeenCalled();
    });

    it('saves the fields the report currently holds, confirms it and marks it as applied', async () => {
      await render(fields({ course: 'A2', realizedMaterial: 'Units 1-8' }));

      expect(await saveAs('  Klasa 5   Semestr  ')).toBeNull();

      expect(gateway.create).toHaveBeenCalledWith(
        UID,
        'klasa 5 semestr',
        jasmine.objectContaining({
          name: 'Klasa 5   Semestr',
          fields: fields({ course: 'A2', realizedMaterial: 'Units 1-8' }),
        })
      );
      expect(snackbarMessages()).toEqual([{ type: 'success', title: 'templates.saved' }]);
      expect(listedNames()).toEqual(['Klasa 5   Semestr']);
      expect(chosenId()).toBe('klasa 5 semestr');
      expect(appliedNames).toEqual(['Klasa 5   Semestr']);
    });

    it('saves under its own kind, with that kind`s lead text in the dialog', async () => {
      gateway.list.and.resolveTo([stored('maluchy', 'Maluchy', fields({ course: 'A2' }))]);

      await render(teddyFields({ age: '4' }), 'teddyEddie');

      // A semester template of the same name does not block a Teddy Eddie one.
      expect(await saveAs('Maluchy')).toBeNull();

      expect((dialogOpen.calls.mostRecent().args[1].data as TemplateNameDialogData).leadKey).toBe(
        'templates.saveDialog.lead.teddyEddie'
      );
      expect(gateway.create).toHaveBeenCalledWith(
        UID,
        'teddyEddie|maluchy',
        jasmine.objectContaining({ kind: 'teddyEddie', name: 'Maluchy', fields: teddyFields({ age: '4' }) })
      );
      expect(listedNames()).toEqual(['Maluchy']);
      expect(chosenId()).toBe('teddyEddie|maluchy');
    });

    it('refuses a duplicate name that differs only in case and spacing', async () => {
      gateway.list.and.resolveTo([stored('klasa 5 semestr', 'Klasa 5 semestr', fields({ course: 'A2' }))]);

      await render();

      expect(await saveAs('KLASA  5   Semestr')).toBe('templates.errors.nameTaken');
      expect(gateway.create).not.toHaveBeenCalled();
      expect(listedNames()).toEqual(['Klasa 5 semestr']);
      expect(appliedNames).toEqual([]);
    });

    it('recovers the list after saving while it was failed', async () => {
      // "Save as template" sits beside the failure block, so it is reachable while
      // the list is not. Leaving the panel in that state hides the new template
      // AND leaves the duplicate-name check running against an empty list.
      spyOn(console, 'error');
      gateway.list.and.rejectWith(firebaseError('unavailable'));

      await render();

      expect(text('.template-panel-failure')).toContain('templates.errors.offline');

      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2' }))]);

      expect(await saveAs('Klasa 5')).toBeNull();
      expect(gateway.create).toHaveBeenCalled();
      expect(fixture.nativeElement.querySelector('.template-panel-failure')).toBeNull();
      expect(listedNames()).toEqual(['Klasa 5']);
    });

    it('does not spend a read reloading when the list was already good', async () => {
      // The service appends the saved template to its cache, so an unconditional
      // reload would cost one Firestore read per save against the Spark budget.
      await render();

      expect(gateway.list).toHaveBeenCalledTimes(1);
      expect(await saveAs('Klasa 5')).toBeNull();
      expect(gateway.create).toHaveBeenCalled();
      expect(gateway.list).toHaveBeenCalledTimes(1);
      expect(listedNames()).toEqual(['Klasa 5']);
    });

    it('tells the dialog about a rejected save and leaves the list unchanged', async () => {
      spyOn(console, 'error');
      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2' }))]);
      gateway.create.and.rejectWith(firebaseError('permission-denied'));

      await render();

      expect(await saveAs('Klasa 6')).toBe('templates.errors.permissionDenied');
      expect(snackbar.show).not.toHaveBeenCalled();
      expect(listedNames()).toEqual(['Klasa 5']);
    });
  });

  describe('apply through the dropdown', () => {
    it('emits nothing for an all-defaults template, says why and puts the dropdown back', async () => {
      // US-01: an empty template applies as a no-op — and no dialog is opened,
      // because there is nothing to ask about.
      gateway.list.and.resolveTo([stored('pusty', 'Pusty', fields())]);

      await render(fields({ course: 'B1' }));
      await choose('pusty');

      expect(applied).toEqual([]);
      expect(dialogOpen).not.toHaveBeenCalled();
      expect(snackbarMessages()).toEqual([
        { type: 'info', title: 'templates.nothingToApply', description: 'templates.nothingChanged' },
      ]);
      expect(chosenId()).toBeNull();
      expect(appliedNames).toEqual([]);
    });

    it('emits without asking when nothing the teacher typed is at stake, and names the template', async () => {
      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2' }))]);

      await render();
      await choose('klasa 5');

      expect(dialogOpen).not.toHaveBeenCalled();
      expect(applied).toEqual([fields({ course: 'A2' })]);
      expect(chosenId()).toBe('klasa 5');
      expect(appliedNames).toEqual(['Klasa 5']);
      expect(snackbarMessages()).toEqual([{ type: 'success', title: 'templates.applied' }]);
    });

    it('lists overwritten and cleared fields separately before emitting', async () => {
      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2', realizedMaterial: null }))]);

      await render(fields({ course: 'B1', realizedMaterial: 'Units 1-8' }));
      await choose('klasa 5');

      expect(dialogOpen).toHaveBeenCalled();
      expect(dialogData().itemGroups).toEqual([
        { titleKey: 'templates.confirmApply.overwritten', items: ['templates.fields.course'] },
        { titleKey: 'templates.confirmApply.cleared', items: ['templates.fields.realizedMaterial'] },
      ]);
      expect(applied).toEqual([fields({ course: 'A2', realizedMaterial: null })]);
      expect(appliedNames).toEqual(['Klasa 5']);
    });

    it('emits nothing and puts the dropdown back on the applied template when the prompt is cancelled', async () => {
      gateway.list.and.resolveTo([
        stored('klasa 5', 'Klasa 5', fields({ course: 'A2' })),
        stored('klasa 6', 'Klasa 6', fields({ course: 'B1' })),
      ]);

      await render();
      await choose('klasa 5');

      // The report now holds Klasa 5's course, so Klasa 6 would overwrite it.
      fixture.componentRef.setInput('currentFields', fields({ course: 'A2' }));
      dialogOpen.and.returnValue(dialogClosingWith(false));
      await choose('klasa 6');

      expect(applied).toEqual([fields({ course: 'A2' })]);
      expect(chosenId()).toBe('klasa 5');
      expect(appliedNames).toEqual(['Klasa 5']);
    });

    it('applies the template the dropdown already shows when it is picked again', async () => {
      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2' }))]);

      await render();
      await choose('klasa 5');

      // The teacher changed the course by hand, then picks the same template to put it back.
      fixture.componentRef.setInput('currentFields', fields({ course: 'B1' }));
      await choose('klasa 5');

      expect(dialogOpen).toHaveBeenCalledTimes(1);
      expect(applied).toEqual([fields({ course: 'A2' }), fields({ course: 'A2' })]);
      expect(chosenId()).toBe('klasa 5');
      expect(appliedNames).toEqual(['Klasa 5', 'Klasa 5']);
    });

    it('emits nothing when the prompt is dismissed rather than answered', async () => {
      // Escape and a backdrop click both close with `undefined`.
      dialogOpen.and.returnValue(dialogClosingWith(undefined));
      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2' }))]);

      await render(fields({ course: 'B1' }));
      await choose('klasa 5');

      expect(applied).toEqual([]);
      expect(chosenId()).toBeNull();
      expect(snackbar.show).not.toHaveBeenCalled();
    });
  });

  describe('a template handed over from the Templates page', () => {
    let handoff: ReportTemplateHandoffService;

    beforeEach(() => {
      handoff = TestBed.inject(ReportTemplateHandoffService);
    });

    it('applies it once after the list loads, without a prompt on a blank report', async () => {
      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2' }))]);
      handoff.request('klasa 5', 'semester');

      await render();
      await settle();

      expect(dialogOpen).not.toHaveBeenCalled();
      expect(applied).toEqual([fields({ course: 'A2' })]);
      expect(chosenId()).toBe('klasa 5');
      expect(appliedNames).toEqual(['Klasa 5']);
      expect(snackbarMessages()).toEqual([{ type: 'success', title: 'templates.applied' }]);
      expect(handoff.templateId()).toBeNull();
    });

    it('drops an id that is not among the teacher`s templates', async () => {
      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2' }))]);
      handoff.request('usuniety', 'semester');

      await render();
      await settle();

      expect(applied).toEqual([]);
      expect(chosenId()).toBeNull();
      expect(handoff.templateId()).toBeNull();
    });

    it('leaves an id of another report`s template waiting for that report', async () => {
      gateway.list.and.resolveTo([
        stored('klasa 5', 'Klasa 5', fields({ course: 'A2' })),
        storedOf('year', 'year|klasa 5', 'Klasa 5', fields({ course: 'B1' })),
      ]);
      handoff.request('year|klasa 5', 'year');

      await render(fields(), 'semester');
      await settle();

      expect(applied).toEqual([]);
      expect(handoff.templateId()).toBe('year|klasa 5');
    });

    it('takes an id of its own kind', async () => {
      gateway.list.and.resolveTo([storedOf('teddyEddie', 'teddyEddie|maluchy', 'Maluchy', teddyFields({ age: '3' }))]);
      handoff.request('teddyEddie|maluchy', 'teddyEddie');

      await render(teddyFields(), 'teddyEddie');
      await settle();

      expect(applied).toEqual([teddyFields({ age: '3' })]);
      expect(handoff.templateId()).toBeNull();
    });

    it('still applies an empty template as a no-op', async () => {
      gateway.list.and.resolveTo([stored('pusty', 'Pusty', fields())]);
      handoff.request('pusty', 'semester');

      await render();
      await settle();

      expect(applied).toEqual([]);
      expect(snackbarMessages()).toEqual([
        { type: 'info', title: 'templates.nothingToApply', description: 'templates.nothingChanged' },
      ]);
    });

    it('waits for the retry when the load fails', async () => {
      spyOn(console, 'error');
      gateway.list.and.rejectWith(firebaseError('unavailable'));
      handoff.request('klasa 5', 'semester');

      await render();
      await settle();

      expect(handoff.templateId()).toBe('klasa 5');

      gateway.list.and.resolveTo([stored('klasa 5', 'Klasa 5', fields({ course: 'A2' }))]);
      (fixture.nativeElement.querySelector('.template-panel-failure button') as HTMLButtonElement).click();
      await settle();
      await settle();

      expect(applied).toEqual([fields({ course: 'A2' })]);
    });
  });
});
