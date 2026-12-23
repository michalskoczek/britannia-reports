import { BreakpointObserver } from '@angular/cdk/layout';
import { DebugElement, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { SnackbarService } from '../../../services/snackbar.service';
import { MatTooltip } from '@angular/material/tooltip';
import { By } from '@angular/platform-browser';
import { Subject } from 'rxjs';
import { Tab } from '../../../../model/tab.interface';
import { GradeScaleOpener } from '../../../../rating-scale/grade-scale/grade-scale-opener.service';
import { LayoutService, WIDE_QUERY } from '../../../services/layout.service';
import { TabData } from '../../../static-data/tab-data';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { ReportTypeSheetComponent } from './report-type-sheet/report-type-sheet.component';
import { ReportNavComponent } from './report-nav.component';
import { REPORT_NAV_EXPANDED } from '../../../services/ui-state.service';

describe('ReportNavComponent', () => {
  let fixture: ComponentFixture<ReportNavComponent>;
  let requested: string[];
  let isDesktop: WritableSignal<boolean>;
  let isPhone: WritableSignal<boolean>;
  let snackbar: jasmine.SpyObj<SnackbarService>;
  let wide: boolean;
  let openScale: jasmine.Spy;
  let openSheet: jasmine.Spy;
  let sheetDismissed: Subject<Tab | undefined>;

  const [first, second] = TabData.tabs;

  const element = (): HTMLElement => fixture.nativeElement;
  const typeButtons = (): HTMLButtonElement[] => Array.from(element().querySelectorAll('button.type'));
  const toggleButton = (): HTMLButtonElement => element().querySelector<HTMLButtonElement>('[aria-expanded]')!;
  const activeIds = (): string[] =>
    typeButtons()
      .filter((button: HTMLButtonElement) => button.getAttribute('aria-current') === 'page')
      .map((button: HTMLButtonElement) => button.id);

  /** What a screen reader announces for a button: its `aria-label`, else its text outside `aria-hidden`. */
  const accessibleName = (button: HTMLButtonElement): string => {
    const label: string | null = button.getAttribute('aria-label');

    if (label !== null) {
      return label;
    }

    const copy = button.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden: Element) => hidden.remove());

    return copy.textContent!.trim();
  };

  const create = (): void => {
    fixture = TestBed.createComponent(ReportNavComponent);
    fixture.componentInstance.requestTab.subscribe((tab: Tab) => requested.push(tab.id));
    fixture.componentRef.setInput('activeTabId', first.id);
    fixture.detectChanges();
  };

  beforeEach(() => {
    localStorage.clear();
    requested = [];
    isDesktop = signal(true);
    isPhone = signal(false);
    snackbar = jasmine.createSpyObj<SnackbarService>('SnackbarService', ['show']);
    wide = true;
    openScale = jasmine.createSpy('open');
    sheetDismissed = new Subject<Tab | undefined>();
    openSheet = jasmine.createSpy('open').and.returnValue({ afterDismissed: () => sheetDismissed });

    TestBed.configureTestingModule({
      imports: [ReportNavComponent],
      providers: [
        ...translateTestingProviders,
        { provide: LayoutService, useValue: { isDesktop, isPhone } },
        { provide: SnackbarService, useValue: snackbar },
        { provide: BreakpointObserver, useValue: { isMatched: (query: string) => query === WIDE_QUERY && wide } },
        { provide: GradeScaleOpener, useValue: { open: openScale } },
        { provide: MatBottomSheet, useValue: { open: openSheet } },
      ],
    });
  });

  describe('side panel', () => {
    it('marks exactly the tab it was given', () => {
      create();

      expect(activeIds()).toEqual([first.id]);

      fixture.componentRef.setInput('activeTabId', second.id);
      fixture.detectChanges();

      expect(activeIds()).toEqual([second.id]);
    });

    it('asks for the clicked type without marking it', () => {
      create();

      typeButtons()[1].click();
      fixture.detectChanges();

      expect(requested).toEqual([second.id]);
      expect(activeIds()).toEqual([first.id]);
    });

    it('stays silent when the active type is clicked', () => {
      create();

      typeButtons()[0].click();

      expect(requested).toEqual([]);
    });

    it('starts expanded from 1500 px and collapsed below', () => {
      create();
      expect(toggleButton().getAttribute('aria-expanded')).toBe('true');

      wide = false;
      create();
      expect(toggleButton().getAttribute('aria-expanded')).toBe('false');
    });

    describe('remembered state (S-21)', () => {
      afterEach(() => {
        localStorage.clear();
      });

      it('does not store the state it starts in', () => {
        create();

        expect(localStorage.getItem(REPORT_NAV_EXPANDED)).toBeNull();
      });

      it('keeps the teacher toggle', () => {
        create();
        toggleButton().click();
        fixture.detectChanges();

        expect(toggleButton().getAttribute('aria-expanded')).toBe('false');
        expect(localStorage.getItem(REPORT_NAV_EXPANDED)).toBe('false');

        toggleButton().click();
        fixture.detectChanges();

        expect(localStorage.getItem(REPORT_NAV_EXPANDED)).toBe('true');
      });

      it('starts as the teacher left it, whatever the width', () => {
        localStorage.setItem(REPORT_NAV_EXPANDED, 'false');
        create();
        expect(toggleButton().getAttribute('aria-expanded')).toBe('false');

        localStorage.setItem(REPORT_NAV_EXPANDED, 'true');
        wide = false;
        create();
        expect(toggleButton().getAttribute('aria-expanded')).toBe('true');
      });
    });

    it('names every type by its report, expanded and collapsed', () => {
      create();
      const names: string[] = TabData.tabs.map((tab: Tab) => tab.name);

      expect(typeButtons().map(accessibleName)).toEqual(names);

      toggleButton().click();
      fixture.detectChanges();

      expect(toggleButton().getAttribute('aria-expanded')).toBe('false');
      expect(typeButtons().map((button: HTMLButtonElement) => button.textContent!.trim())).toEqual(
        TabData.tabs.map((tab: Tab) => tab.icon),
      );
      expect(typeButtons().map(accessibleName)).toEqual(names);
    });

    it('explains the bare icons with a tooltip only while collapsed', () => {
      create();
      const tooltips = (): MatTooltip[] =>
        fixture.debugElement.queryAll(By.directive(MatTooltip)).map((node: DebugElement) => node.injector.get(MatTooltip));
      const typeTooltips = (): MatTooltip[] => tooltips().filter((tooltip: MatTooltip) => !tooltip.disabled);

      expect(typeTooltips().map((tooltip: MatTooltip) => tooltip.message)).toEqual(['reportNav.collapse']);

      toggleButton().click();
      fixture.detectChanges();

      expect(typeTooltips().map((tooltip: MatTooltip) => tooltip.message)).toEqual([
        'reportNav.expand',
        ...TabData.tabs.map((tab: Tab) => tab.name),
        'gradeScale.title',
      ]);
    });

    it('shows the grade scale expanded, and opens it from an icon collapsed', () => {
      create();

      expect(element().querySelector('app-grade-scale.inline')).not.toBeNull();
      expect(element().querySelector('button.scale-icon')).toBeNull();

      toggleButton().click();
      fixture.detectChanges();

      expect(element().querySelector('app-grade-scale')).toBeNull();

      element().querySelector<HTMLButtonElement>('button.scale-icon')!.click();

      expect(openScale).toHaveBeenCalledTimes(1);
    });
  });

  describe('type bar below 1024 px', () => {
    beforeEach(() => {
      isDesktop.set(false);
      create();
    });

    const barType = (): HTMLButtonElement => element().querySelector<HTMLButtonElement>('button.bar-type')!;

    it('shows only the active type, and no panel', () => {
      expect(typeButtons()).toEqual([]);
      expect(barType().textContent).toContain(first.name);
    });

    it('asks for the type chosen in the sheet', async () => {
      barType().click();

      expect(openSheet).toHaveBeenCalledWith(ReportTypeSheetComponent, { data: { activeTabId: first.id } });

      sheetDismissed.next(second);
      sheetDismissed.complete();
      await fixture.whenStable();

      expect(requested).toEqual([second.id]);
    });

    it('stays silent when the sheet closes on the active type or without a choice', async () => {
      for (const chosen of [first, undefined]) {
        sheetDismissed = new Subject<Tab | undefined>();
        barType().click();
        sheetDismissed.next(chosen);
        sheetDismissed.complete();
        await fixture.whenStable();
      }

      expect(requested).toEqual([]);
    });

    it('opens the grade scale', () => {
      element().querySelector<HTMLButtonElement>('button.bar-scale')!.click();

      expect(openScale).toHaveBeenCalledTimes(1);
    });

    const pdfButton = (): HTMLButtonElement | null => element().querySelector<HTMLButtonElement>('button.bar-pdf');

    it('shows no PDF preview icon while the report offers none', () => {
      expect(pdfButton()).toBeNull();
    });

    it('asks for the PDF preview from an icon named for it, while the report offers one', () => {
      let asked = 0;
      fixture.componentInstance.openPreview.subscribe(() => asked++);
      fixture.componentRef.setInput('previewAvailable', true);
      fixture.detectChanges();

      expect(accessibleName(pdfButton()!)).toBe('pdfPreview.open');

      pdfButton()!.click();

      expect(asked).toBe(1);
    });
  });

  describe('"Generuj PDF" on a phone (S-28)', () => {
    let asked: number;

    const downloadButton = (): HTMLButtonElement | null =>
      element().querySelector<HTMLButtonElement>('button.bar-download');
    const offer = (missingMessage = ''): void => {
      fixture.componentRef.setInput('pdfDownload', {
        disabled: missingMessage !== '',
        missingMessage,
        download: () => undefined,
      });
      fixture.detectChanges();
    };

    beforeEach(() => {
      isDesktop.set(false);
      isPhone.set(true);
      create();
      asked = 0;
      fixture.componentInstance.downloadPdf.subscribe(() => asked++);
    });

    it('shows no button while the report offers no download', () => {
      expect(downloadButton()).toBeNull();
    });

    it('shows it last in the row, with its own name and icon, and asks for the PDF on a tap', () => {
      fixture.componentRef.setInput('previewAvailable', true);
      offer();

      const buttons: HTMLButtonElement[] = Array.from(element().querySelectorAll('.bar button'));

      expect(buttons[buttons.length - 1]).toBe(downloadButton()!);
      expect(accessibleName(downloadButton()!)).toBe('downloadPDF');
      expect(downloadButton()!.textContent!.trim()).toBe('download');
      expect(downloadButton()!.hasAttribute('aria-disabled')).toBeFalse();
      expect(downloadButton()!.hasAttribute('aria-describedby')).toBeFalse();

      downloadButton()!.click();

      expect(asked).toBe(1);
      expect(snackbar.show).not.toHaveBeenCalled();
    });

    it('names the missing fields on a tap instead of downloading', () => {
      offer('Uzupełnij: Klasa');

      expect(downloadButton()!.disabled).toBeFalse();
      expect(downloadButton()!.getAttribute('aria-disabled')).toBe('true');

      const description: HTMLElement = element().querySelector<HTMLElement>(
        `#${downloadButton()!.getAttribute('aria-describedby')}`
      )!;

      expect(description.textContent).toBe('Uzupełnij: Klasa');

      downloadButton()!.click();

      expect(asked).toBe(0);
      expect(snackbar.show).toHaveBeenCalledOnceWith({ type: 'warning', title: 'Uzupełnij: Klasa' });
    });

    it('leaves the button to the report from 640 px', () => {
      offer();
      isPhone.set(false);
      fixture.detectChanges();

      expect(downloadButton()).toBeNull();
    });
  });

  it('has no PDF preview icon in the side panel, where the shell shows the column', () => {
    create();
    fixture.componentRef.setInput('previewAvailable', true);
    fixture.detectChanges();

    expect(element().querySelector('button.bar-pdf')).toBeNull();
  });
});
