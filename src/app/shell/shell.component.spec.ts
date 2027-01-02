import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { TemplateKind } from '../model/report-template.interface';
import { LayoutService } from '../shared/services/layout.service';
import { TabData } from '../shared/static-data/tab-data';
import { ReportStudentHandoffService } from '../students/report-student-handoff.service';
import { ReportTemplateHandoffService } from '../templates/report-template-handoff.service';
import { semestrReportTestingProviders } from '../shared/testing/semestr-report-testing';
import { translateTestingProviders } from '../shared/testing/translate-testing';
import { animationsDisabledTestingProviders } from '../shared/testing/animations-testing';
import { ShellComponent } from './shell.component';
import { UnsavedReportService } from './unsaved-report.service';
import { By } from '@angular/platform-browser';
import { CambridgeReportComponent } from '../cambridge-report/cambridge-report.component';
import { readCambridgeCsv } from '../helper/cambridge/csv/read-cambridge-csv';
import { YLE_CSV } from '../shared/testing/cambridge-csv-fixtures';
import { PDF_PREVIEW_RENDERER } from '../shared/components/pdf-preview/pdf-preview-renderer';
import { PdfDownloadService } from './pdf-download.service';
import { PdfPreviewService } from './pdf-preview.service';
import { PDF_PREVIEW_COLLAPSED } from '../shared/services/ui-state.service';

/** Real report components and the real dialog: what is checked is that the pieces meet. */
describe('ShellComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;
  let previewRenderer: jasmine.SpyObj<{ blob(definition: unknown): Promise<Blob>; open(definition: unknown): Promise<void> }>;

  const element = (): HTMLElement => fixture.nativeElement;
  const dialog = (): HTMLElement | null => document.querySelector('app-confirm-dialog');
  const nameInput = (): HTMLInputElement =>
    element().querySelector<HTMLInputElement>('app-input-text[formControlName="studentName"] input')!;
  const activeIds = (): string[] =>
    Array.from(element().querySelectorAll('app-report-nav button[aria-current="page"]')).map((tab: Element) => tab.id);

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const openTab = async (id: string): Promise<void> => {
    element().querySelector<HTMLButtonElement>(`#${id}`)!.click();
    await settle();
  };

  const typeName = async (): Promise<void> => {
    nameInput().value = 'Jan Testowy';
    nameInput().dispatchEvent(new Event('input'));
    await settle();
  };

  const answer = async (action: 'cancel' | 'confirm'): Promise<void> => {
    dialog()!.querySelector<HTMLButtonElement>(`.confirm-dialog-${action} button`)!.click();
    await settle();
  };

  const pressEscape = async (): Promise<void> => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    await settle();
  };

  beforeEach(async () => {
    // How a teacher left the panels is kept in this browser; every test starts from a clean one.
    localStorage.clear();
    // Never a real PDF in this spec: a render that does not finish, an open that does nothing.
    previewRenderer = jasmine.createSpyObj('PdfPreviewRenderer', {
      blob: new Promise<Blob>(() => undefined),
      open: Promise.resolve(),
    });

    TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [
        ...translateTestingProviders,
        ...animationsDisabledTestingProviders,
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
        // The side panel, whose type buttons carry the tab ids; the type bar below 1024 px has its own spec.
        { provide: LayoutService, useValue: { isDesktop: signal(true), isPhone: signal(false) } },
        { provide: PDF_PREVIEW_RENDERER, useValue: previewRenderer },
      ],
    });

    fixture = TestBed.createComponent(ShellComponent);
    await settle();
  });

  it('starts on the default tab', () => {
    expect(activeIds()).toEqual([TabData.tabs.find((tab) => tab.defaultActive)!.id]);
  });

  TabData.tabs.forEach(({ id }) => {
    const other: string = TabData.tabs.find((tab) => tab.id !== id)!.id;

    it(`asks before "${id}" is dropped, once something is typed in it`, async () => {
      await openTab(id);
      await typeName();
      await openTab(other);

      expect(dialog()).not.toBeNull();
      expect(activeIds()).toEqual([id]);

      await answer('cancel');

      expect(dialog()).toBeNull();
      expect(activeIds()).toEqual([id]);
      expect(nameInput().value).toBe('Jan Testowy');

      await openTab(other);
      await answer('confirm');

      expect(activeIds()).toEqual([other]);
      expect(nameInput().value).toBe('');
    });

    it(`does not ask about an untouched "${id}"`, async () => {
      await openTab(id);
      await openTab(other);

      expect(dialog()).toBeNull();
      expect(activeIds()).toEqual([other]);
    });
  });

  it('stays on Escape', async () => {
    const [first, second] = TabData.tabs;

    await openTab(first.id);
    await typeName();
    await openTab(second.id);
    await pressEscape();

    expect(dialog()).toBeNull();
    expect(activeIds()).toEqual([first.id]);
    expect(nameInput().value).toBe('Jan Testowy');
  });

  it('asks after a choice that rebuilds the tables', async () => {
    await openTab('teddy-eddie-report');

    element().querySelector<HTMLElement>('app-select[formControlName="age"] .mat-mdc-select-trigger')!.click();
    await settle();
    document.querySelector<HTMLElement>('mat-option')!.click();
    await settle();

    expect(element().querySelector('[formArrayName="teddyEddieArray"] .path-card')).not.toBeNull();

    await openTab('cambridge');

    expect(dialog()).not.toBeNull();

    await answer('cancel');
  });

  describe('an open Cambridge group (S-15)', () => {
    const openGroup = async (): Promise<void> => {
      await openTab('cambridge');

      const result = readCambridgeCsv(YLE_CSV);
      const cambridge: CambridgeReportComponent = fixture.debugElement.query(
        By.directive(CambridgeReportComponent)
      ).componentInstance;

      if (result.ok) {
        cambridge.openGroup({ fileName: 'yle.csv', students: result.students });
      }

      await settle();
    };

    it('asks before it is left, with wording about the group, though nothing was typed', async () => {
      await openGroup();
      await openTab('semester-report');

      expect(dialog()).not.toBeNull();
      expect(dialog()!.textContent).toContain('cambridgeGroup.leave.title');
      expect(activeIds()).toEqual(['cambridge']);

      await answer('confirm');

      expect(activeIds()).toEqual(['semester-report']);
    });

    it('asks with the report wording again once the group is gone', async () => {
      await openGroup();
      await openTab('semester-report');
      await answer('confirm');

      await typeName();
      await openTab('cambridge');

      expect(dialog()!.textContent).toContain('unsavedReport.title');

      await answer('cancel');
    });
  });

  describe('a student handed over from the roster', () => {
    let handoff: ReportStudentHandoffService;

    /** The roster's side: the id is written, then the shell is mounted by the navigation. */
    const arriveWith = async (studentId: string, reportId = 'semester-report'): Promise<void> => {
      fixture.destroy();
      handoff.request(studentId, reportId);
      fixture = TestBed.createComponent(ShellComponent);
      await settle();
    };

    beforeEach(() => {
      handoff = TestBed.inject(ReportStudentHandoffService);
    });

    ['semester-report', 'end-of-year-report', 'cambridge', 'teddy-eddie-report'].forEach((reportId: string) => {
      it(`opens the chosen ${reportId}, which has a student picker`, async () => {
        await arriveWith('jan', reportId);

        expect(activeIds()).toEqual([reportId]);
        expect(element().querySelector('app-student-picker')).not.toBeNull();
      });
    });

    it('is dropped when the teacher leaves the shell before it is taken', async () => {
      // The spec session is anonymous, so the picker never loads a roster to take the id from.
      await arriveWith('jan');

      expect(handoff.studentId()).toBe('jan');

      fixture.destroy();

      expect(handoff.studentId()).toBeNull();
    });
  });

  describe('a template handed over from the Templates page', () => {
    let handoff: ReportTemplateHandoffService;

    /** The page's side: the id is written, then the shell is mounted by the navigation. */
    const arriveWith = async (templateId: string, kind: TemplateKind = 'semester'): Promise<void> => {
      fixture.destroy();
      handoff.request(templateId, kind);
      fixture = TestBed.createComponent(ShellComponent);
      await settle();
    };

    beforeEach(() => {
      handoff = TestBed.inject(ReportTemplateHandoffService);
    });

    it('opens the semester report, whose template panel takes it', async () => {
      await arriveWith('klasa 5');

      expect(activeIds()).toEqual(['semester-report']);
      expect(element().querySelector('app-template-panel')).not.toBeNull();
    });

    const reportsByKind: [TemplateKind, string][] = [
      ['year', 'end-of-year-report'],
      ['teddyEddie', 'teddy-eddie-report'],
      ['cambridge', 'cambridge'],
    ];

    reportsByKind.forEach(([kind, tabId]: [TemplateKind, string]) => {
      it(`opens the report of a ${kind} template, whose template panel takes it`, async () => {
        await arriveWith(`${kind}|klasa 5`, kind);

        expect(activeIds()).toEqual([tabId]);
        expect(element().querySelector('app-template-panel')).not.toBeNull();
      });
    });

    it('is dropped when the teacher leaves the shell before it is taken', async () => {
      // The spec session is anonymous, so the panel never loads a list to take the id from.
      await arriveWith('klasa 5');

      expect(handoff.templateId()).toBe('klasa 5');

      fixture.destroy();

      expect(handoff.templateId()).toBeNull();
    });
  });

  describe('the PDF preview (S-17)', () => {
    let preview: PdfPreviewService;

    const column = (): HTMLElement | null => element().querySelector('app-pdf-preview');
    const aside = (): HTMLElement => element().querySelector<HTMLElement>('aside.preview')!;
    const shell = (): HTMLElement => element().querySelector<HTMLElement>('main.shell')!;

    beforeEach(() => {
      preview = TestBed.inject(PdfPreviewService);
    });

    afterEach(() => {
      preview.clear();
      localStorage.clear();
    });

    it('shows the column for the semester report, which registers its PDF', () => {
      expect(preview.available()).toBeTrue();
      expect(column()).not.toBeNull();
      expect(shell().classList).toContain('shell--preview');
    });

    it('shows the column for the year-end report, which registers its PDF (S-18)', async () => {
      await openTab('end-of-year-report');

      expect(preview.available()).toBeTrue();
      expect(column()).not.toBeNull();
      expect(shell().classList).toContain('shell--preview');
    });

    it('shows the column for the Teddy Eddie report, which registers its PDF (S-19)', async () => {
      await openTab('teddy-eddie-report');

      expect(preview.available()).toBeTrue();
      expect(column()).not.toBeNull();
      expect(shell().classList).toContain('shell--preview');
    });

    it('shows the column for the Cambridge report, which registers its PDF (S-20)', async () => {
      await openTab('cambridge');

      expect(preview.available()).toBeTrue();
      expect(column()).not.toBeNull();
      expect(aside().getAttribute('aria-hidden')).toBeNull();
      expect(shell().classList).toContain('shell--preview');
    });

    it('shows nothing while nothing is registered', async () => {
      preview.clear();
      await settle();

      expect(column()).toBeNull();
      expect(aside().getAttribute('aria-hidden')).toBe('true');
      expect(shell().classList).not.toContain('shell--preview');
      expect(element().querySelector('button.bar-pdf')).toBeNull();
    });

    it('shows the column from 1024 px while a report is registered, and drops it on clear', async () => {
      preview.register(signal({ content: ['a'] }));
      await settle();

      expect(column()).not.toBeNull();
      expect(aside().getAttribute('aria-hidden')).toBeNull();
      expect(shell().classList).toContain('shell--preview');

      preview.clear();
      await settle();

      expect(column()).toBeNull();
      expect(shell().classList).not.toContain('shell--preview');
    });

    it('starts as the rail when nothing is stored (S-21)', () => {
      expect(shell().classList).toContain('shell--preview-collapsed');
      expect(element().querySelector('app-pdf-preview button.rail')).not.toBeNull();
      expect(localStorage.getItem(PDF_PREVIEW_COLLAPSED)).toBeNull();
    });

    it('keeps the teacher opening and closing the column (S-21)', async () => {
      element().querySelector<HTMLButtonElement>('app-pdf-preview button.rail')!.click();
      await settle();

      expect(shell().classList).not.toContain('shell--preview-collapsed');
      expect(localStorage.getItem(PDF_PREVIEW_COLLAPSED)).toBe('false');

      element().querySelector<HTMLButtonElement>('app-pdf-preview button[aria-expanded="true"]')!.click();
      await settle();

      expect(shell().classList).toContain('shell--preview-collapsed');
      expect(element().querySelector('app-pdf-preview button.rail')).not.toBeNull();
      expect(localStorage.getItem(PDF_PREVIEW_COLLAPSED)).toBe('true');
    });

    it('opens the column the teacher left open (S-21)', async () => {
      localStorage.setItem(PDF_PREVIEW_COLLAPSED, 'false');
      fixture.destroy();
      fixture = TestBed.createComponent(ShellComponent);
      await settle();

      expect(shell().classList).toContain('shell--preview');
      expect(shell().classList).not.toContain('shell--preview-collapsed');
      expect(element().querySelector('app-pdf-preview button[aria-expanded="true"]')).not.toBeNull();
    });

    describe('below 1024 px', () => {
      beforeEach(async () => {
        (TestBed.inject(LayoutService).isDesktop as WritableSignal<boolean>).set(false);
        await settle();
        // The semester report's column rendered while the shell was still on a desktop.
        previewRenderer.blob.calls.reset();
      });

      it('renders no column, and opens the current PDF from the type bar', async () => {
        preview.register(signal({ content: ['a'] }));
        await settle();

        expect(column()).toBeNull();

        element().querySelector<HTMLButtonElement>('button.bar-pdf')!.click();

        expect(previewRenderer.open).toHaveBeenCalledOnceWith({ content: ['a'] });
        expect(previewRenderer.blob).not.toHaveBeenCalled();
      });
    });

    it('forgets the registration when the shell is destroyed', async () => {
      preview.register(signal({ content: ['a'] }));
      await settle();
      fixture.destroy();

      expect(preview.available()).toBeFalse();
    });
  });

  describe('the download on a phone (S-28)', () => {
    let downloads: PdfDownloadService;

    const button = (): HTMLButtonElement | null => element().querySelector('button.bar-download');

    beforeEach(async () => {
      downloads = TestBed.inject(PdfDownloadService);
      const layout: LayoutService = TestBed.inject(LayoutService);
      (layout.isDesktop as WritableSignal<boolean>).set(false);
      (layout.isPhone as WritableSignal<boolean>).set(true);
      await settle();
    });

    it('calls the download the active report registered', async () => {
      const download: jasmine.Spy = jasmine.createSpy('download');
      downloads.register(signal({ disabled: false, missingMessage: '', download }));
      await settle();

      button()!.click();

      expect(download).toHaveBeenCalledTimes(1);
    });

    it('shows the button of the default report, disabled on a blank form', () => {
      expect(button()!.getAttribute('aria-disabled')).toBe('true');
    });

    it('forgets the registration when the shell is destroyed', async () => {
      downloads.register(signal({ disabled: false, missingMessage: '', download: () => undefined }));
      fixture.destroy();

      expect(downloads.current()).toBeNull();
    });
  });

  it('forgets the report when it is destroyed', async () => {
    await typeName();
    fixture.destroy();

    expect(await TestBed.inject(UnsavedReportService).confirmLeave()).toBeTrue();
    expect(dialog()).toBeNull();
  });
});
