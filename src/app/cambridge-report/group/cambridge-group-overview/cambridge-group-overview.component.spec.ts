import { Component, signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatDialog } from '@angular/material/dialog';
import { CambridgeGroupOverviewComponent } from './cambridge-group-overview.component';
import { CambridgeGroup } from '../cambridge-group';
import { readCambridgeCsv } from '../../../helper/cambridge/csv/read-cambridge-csv';
import { YLE_CSV } from '../../../shared/testing/cambridge-csv-fixtures';
import { translateTestingProviders } from '../../../shared/testing/translate-testing';
import { animationsDisabledTestingProviders } from '../../../shared/testing/animations-testing';
import { LayoutService } from '../../../shared/services/layout.service';
import { courses } from '../../../shared/select-values';
import { ImportedCambridgeStudent } from '../../../model/cambridge-import.interface';
import { By } from '@angular/platform-browser';
import { CambridgeGroupSettingsComponent } from '../cambridge-group-settings/cambridge-group-settings.component';
import { CambridgeGroupDownloadComponent } from '../cambridge-group-download/cambridge-group-download.component';

describe('CambridgeGroupOverviewComponent', () => {
  let fixture: ComponentFixture<CambridgeGroupOverviewComponent>;
  let group: CambridgeGroup;
  let isDesktop: WritableSignal<boolean>;
  let isPhone: WritableSignal<boolean>;
  let sheetOpen: jasmine.Spy;
  let dialogOpen: jasmine.Spy;

  const element = (): HTMLElement => fixture.nativeElement;
  const text = (selector: string): string => element().querySelector(selector)?.textContent?.trim() ?? '';
  const rowNames = (): string[] =>
    Array.from(element().querySelectorAll('.row-name')).map((name: Element) => name.textContent!.trim());
  const button = (label: string): HTMLButtonElement =>
    Array.from(element().querySelectorAll<HTMLButtonElement>('button')).find((each: HTMLButtonElement) =>
      (each.textContent ?? '').includes(label)
    )!;

  const yle = (): ImportedCambridgeStudent[] => {
    const result = readCambridgeCsv(YLE_CSV);

    if (!result.ok) {
      throw new Error(result.errorKey);
    }

    return result.students;
  };

  const create = (desktop: boolean): void => {
    isDesktop.set(desktop);
    fixture = TestBed.createComponent(CambridgeGroupOverviewComponent);
    fixture.componentRef.setInput('group', group);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    isDesktop = signal(true);
    isPhone = signal(false);
    sheetOpen = jasmine.createSpy('open').and.returnValue({ afterDismissed: () => ({ subscribe: () => {} }) });
    dialogOpen = jasmine.createSpy('dialogOpen');

    await TestBed.configureTestingModule({
      imports: [CambridgeGroupOverviewComponent],
      providers: [
        ...translateTestingProviders,
        ...animationsDisabledTestingProviders,
        provideNativeDateAdapter(),
        { provide: LayoutService, useValue: { isDesktop, isPhone } },
        { provide: MatBottomSheet, useValue: { open: sheetOpen } },
        { provide: MatDialog, useValue: { open: dialogOpen } },
      ],
    }).compileComponents();

    group = new CambridgeGroup('yle.csv', yle());
  });

  it('names the file, its exam types and the progress', () => {
    create(true);

    expect(text('.file-name')).toBe('yle.csv');
    expect(text('.file')).toContain('STARTERS, MOVERS');
    expect(element().querySelector('progress')!.value).toBe(0);
  });

  it('lists every student with their scores, an unmarked part as a dash', () => {
    group.reports.update((reports) =>
      reports.map((report, index) =>
        index === 1 ? { ...report, speakingA1Array: [{ date: null, score: null, result: null }] } : report
      )
    );
    create(true);

    expect(rowNames()).toEqual(['Anna Alaniak', 'Asia Nowak']);
    expect(element().querySelectorAll('.row-scores')[1].textContent).toContain('–');
  });

  it('marks a student with warnings in the list and lists the values with their original text', () => {
    create(true);

    // "3b" matches no class of the form unambiguously.
    expect(element().querySelectorAll('.row-warning').length).toBe(2);
    expect(text('.warnings-list')).toContain('„3b”');
  });

  it('drops a warning once its field is filled, and the box and the mark with the last one', () => {
    create(true);
    // Every warning of the fixture is the class "3b"; the box lists only what is still empty.
    group.reports.update((reports) => reports.map((report) => ({ ...report, class: '3b' })));
    fixture.detectChanges();

    expect(element().querySelector('.warnings')).toBeNull();
    expect(element().querySelectorAll('.row-warning').length).toBe(0);

    group.trackSelected({ ...group.reports()[0], class: null });
    fixture.detectChanges();

    expect(text('.warnings-list')).toContain('„3b”');
    expect(element().querySelectorAll('.row-warning').length).toBe(1);
  });

  it('filters and searches the list', () => {
    create(true);

    group.approve();
    fixture.detectChanges();

    button('cambridgeGroup.filter.reviewed').click();
    fixture.detectChanges();
    expect(rowNames()).toEqual(['Anna Alaniak']);

    button('cambridgeGroup.filter.all').click();
    const search: HTMLInputElement = element().querySelector('.search-input')!;
    search.value = 'asia';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(rowNames()).toEqual(['Asia Nowak']);
  });

  it('skips and restores the student on screen', () => {
    create(true);

    button('cambridgeGroup.skip').click();
    fixture.detectChanges();

    expect(group.selectedSkipped()).toBeTrue();
    expect(element().querySelector('.entry--skipped')).not.toBeNull();

    button('cambridgeGroup.restore').click();
    fixture.detectChanges();

    expect(group.selectedSkipped()).toBeFalse();
  });

  it('approves and moves to the next student', () => {
    create(true);

    button('cambridgeGroup.approve').click();
    fixture.detectChanges();

    expect(group.statusOf(0)).toBe('reviewed');
    expect(group.selectedIndex()).toBe(1);
    expect(text('.student-position')).toContain('cambridgeGroup.position');
  });

  it('asks the report to close the group', () => {
    create(true);
    const closed = jasmine.createSpy('closed');
    fixture.componentInstance.closeGroup.subscribe(closed);

    element().querySelector<HTMLButtonElement>('.overview-header .icon-button')!.click();

    expect(closed).toHaveBeenCalled();
  });

  it('applies the shared settings to every student from the card', () => {
    create(true);

    const settings: CambridgeGroupSettingsComponent = fixture.debugElement.query(
      By.directive(CambridgeGroupSettingsComponent)
    ).componentInstance;
    settings['form'].controls.course.setValue(courses[4]);
    element().querySelector<HTMLFormElement>('form.settings')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(group.reports().map((report) => report.course)).toEqual([courses[4], courses[4]]);
    expect(group.reports().map((report) => report.typeOfExam)).toEqual(['Cambridge STARTERS', 'Cambridge MOVERS']);
  });

  it('keeps a shared setting not applied yet when the teacher goes to another student', () => {
    group.connect({
      readReport: () => group.reports()[group.selectedIndex()],
      writeReport: () => {},
      buildPdf: () => null,
    });
    create(true);

    const chips = (): HTMLInputElement[] =>
      Array.from(element().querySelectorAll<HTMLInputElement>('.settings-card app-chips input'));
    const untouched: number = chips().findIndex((chip: HTMLInputElement) => !chip.checked);

    chips()[untouched].click();
    fixture.detectChanges();
    group.next();
    fixture.detectChanges();

    expect(chips()[untouched].checked).toBeTrue();

    element().querySelector<HTMLFormElement>('form.settings')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const chosen: string = chips()[untouched].value;
    expect(group.reports().every((report) => report.teachers?.includes(chosen))).toBeTrue();
  });

  it('sets the shared settings apart: who they apply to, and one line of them once collapsed', () => {
    create(true);

    expect(text('.settings-card .settings-scope')).toBe('cambridgeGroup.settings.scope');
    expect(element().querySelector('.settings-summary')).toBeNull();

    button('cambridgeGroup.settings.title').click();
    fixture.detectChanges();

    // The two YLE students have different courses in the file.
    expect(text('.settings-summary')).toContain('cambridgeGroup.warning.course: cambridgeGroup.settings.differs');
  });

  it("opens the student's part with their name", () => {
    create(true);

    expect(text('.student-divider')).toBe('cambridgeGroup.studentReport');
    expect(element().querySelector('.detail-scroll .student-divider')).not.toBeNull();
  });

  it('keeps the bottom bar out of the scrolling area', () => {
    create(true);

    expect(element().querySelector('.detail-scroll .student-bar')).toBeNull();
    expect(element().querySelector('.detail-column > .student-bar')).not.toBeNull();
    expect(element().querySelector('.detail-scroll .warnings')).not.toBeNull();
  });

  it('says a setting is not applied yet, and makes applying the main action, until it is applied', () => {
    group.connect({
      readReport: () => group.reports()[group.selectedIndex()],
      writeReport: () => {},
      buildPdf: () => null,
    });
    create(true);

    const pending = (): string => text('.settings-card .pending');
    const applyIsSecondary = (): boolean =>
      element().querySelector('.settings-actions app-button button')!.classList.contains('button--secondary');
    const chips = (): HTMLInputElement[] =>
      Array.from(element().querySelectorAll<HTMLInputElement>('.settings-card app-chips input'));

    expect(pending()).toBe('');
    expect(applyIsSecondary()).toBeTrue();

    chips()
      .find((chip: HTMLInputElement) => !chip.checked)!
      .click();
    fixture.detectChanges();

    expect(pending()).toContain('cambridgeGroup.settings.pending');
    expect(applyIsSecondary()).toBeFalse();

    element().querySelector<HTMLFormElement>('form.settings')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(pending()).toBe('');
    expect(applyIsSecondary()).toBeTrue();
  });

  it('marks a setting the students disagree on', () => {
    create(true);

    // The two YLE students have different courses in the file.
    expect(element().querySelectorAll('.differs').length).toBeGreaterThan(0);
  });

  it('offers the group download with the number of PDFs and opens it with the group', () => {
    create(true);

    const download: HTMLButtonElement = element().querySelector('.download-open button')!;
    expect(download.textContent).toContain('cambridgeGroup.download.open');
    expect(download.disabled).toBeFalse();

    download.click();

    expect(dialogOpen).toHaveBeenCalledOnceWith(
      CambridgeGroupDownloadComponent,
      jasmine.objectContaining({ data: { group } })
    );
  });

  it('names the group download in the form its count takes', () => {
    create(true);

    expect(text('.download-open button')).toContain('cambridgeGroup.download.open.few');

    group.skip();
    fixture.detectChanges();

    expect(group.pdfCount()).toBe(1);
    expect(text('.download-open button')).toContain('cambridgeGroup.download.open.one');
  });

  it('disables the group download when every student is skipped', () => {
    create(true);

    group.skip();
    group.select(1);
    group.skip();
    fixture.detectChanges();

    expect(group.pdfCount()).toBe(0);
    expect(element().querySelector<HTMLButtonElement>('.download-open button')!.disabled).toBeTrue();
  });

  describe('below 1024 px', () => {
    it('offers the group download as an icon with its own name', () => {
      create(false);

      expect(element().querySelector('.download-open')).toBeNull();
      const icon: HTMLButtonElement = element().querySelector('.download-open-icon')!;
      expect(icon.getAttribute('aria-label')).toBe('cambridgeGroup.download.openIcon');

      icon.click();

      expect(dialogOpen).toHaveBeenCalled();
    });

    it('shows the list first, then the student, with a way back', () => {
      create(false);

      const overview: HTMLElement = element().querySelector('.overview')!;
      expect(overview.classList).not.toContain('overview--detail');

      element().querySelectorAll<HTMLButtonElement>('.entry')[1].click();
      fixture.detectChanges();

      expect(group.selectedIndex()).toBe(1);
      expect(overview.classList).toContain('overview--detail');

      button('arrow_back').click();
      fixture.detectChanges();

      expect(overview.classList).not.toContain('overview--detail');
    });

    it('opens the shared settings in a bottom sheet', () => {
      create(false);

      expect(element().querySelector('.settings-card')).toBeNull();

      button('cambridgeGroup.settings.title').click();

      expect(sheetOpen).toHaveBeenCalled();
    });
  });

  describe('the collapsible bars on a phone (S-28)', () => {
    const headerToggle = (): HTMLButtonElement | null => element().querySelector('.header-toggle');
    const barToggle = (): HTMLButtonElement | null => element().querySelector('.student-bar-toggle');
    const buttonsIn = (selector: string): number => element().querySelectorAll(`${selector} button`).length;
    const click = (target: HTMLButtonElement | null): void => {
      target!.click();
      fixture.detectChanges();
    };

    beforeEach(() => isPhone.set(true));

    it('start expanded, with a name and aria-expanded', () => {
      create(false);

      expect(headerToggle()!.getAttribute('aria-expanded')).toBe('true');
      expect(headerToggle()!.getAttribute('aria-label')).toBe('cambridgeGroup.collapseHeader');
      expect(barToggle()!.getAttribute('aria-expanded')).toBe('true');
      expect(barToggle()!.getAttribute('aria-label')).toBe('cambridgeGroup.collapseStudentBar');
      expect(element().querySelector('.file')).not.toBeNull();
      expect(element().querySelector('.student-actions')).not.toBeNull();
    });

    it('leave only the title and the toggle in a collapsed header, and bring the rest back', () => {
      create(false);
      const toggle: HTMLButtonElement = headerToggle()!;

      click(toggle);

      expect(text('.overview-header .title')).toBe('cambridgeGroup.title');
      expect(buttonsIn('.overview-header')).toBe(1);
      expect(element().querySelector('.file')).toBeNull();
      expect(element().querySelector('.review-progress')).toBeNull();
      // The same element, so the focus stays on it.
      expect(headerToggle()).toBe(toggle);
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(toggle.getAttribute('aria-label')).toBe('cambridgeGroup.expandHeader');
      // The other bar is not affected.
      expect(barToggle()!.getAttribute('aria-expanded')).toBe('true');

      click(toggle);

      expect(element().querySelector('.file')).not.toBeNull();
      expect(element().querySelector('.settings-open')).not.toBeNull();
    });

    it('leave only the place, previous, next and the toggle in a collapsed bottom bar', () => {
      create(false);
      const toggle: HTMLButtonElement = barToggle()!;

      click(toggle);

      expect(text('.student-position')).toBe('cambridgeGroup.position');
      expect(buttonsIn('.student-bar')).toBe(3);
      expect(buttonsIn('.student-nav')).toBe(2);
      expect(element().querySelector('.student-row')).toBeNull();
      expect(element().querySelector('.student-actions')).toBeNull();
      expect(barToggle()).toBe(toggle);
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(toggle.getAttribute('aria-label')).toBe('cambridgeGroup.expandStudentBar');
      expect(headerToggle()!.getAttribute('aria-expanded')).toBe('true');

      click(toggle);

      expect(button('arrow_back')).toBeDefined();
      expect(element().querySelector('.student-actions')).not.toBeNull();
    });

    it('stay as the teacher left them while moving between students', () => {
      create(false);
      click(headerToggle());
      click(barToggle());

      click(element().querySelectorAll<HTMLButtonElement>('.student-nav button')[1]);

      expect(group.selectedIndex()).toBe(1);
      expect(headerToggle()!.getAttribute('aria-expanded')).toBe('false');
      expect(barToggle()!.getAttribute('aria-expanded')).toBe('false');
    });

    it('are whole and without a toggle from 640 px, even when collapsed on a phone before', () => {
      create(false);
      click(headerToggle());
      click(barToggle());

      isPhone.set(false);
      fixture.detectChanges();

      expect(headerToggle()).toBeNull();
      expect(barToggle()).toBeNull();
      expect(element().querySelector('.file')).not.toBeNull();
      expect(element().querySelector('.student-actions')).not.toBeNull();
    });
  });
});

@Component({
  imports: [CambridgeGroupOverviewComponent],
  template: `
    <app-cambridge-group-overview [group]="group">
      <form class="probe-form"></form>
      <button class="probe-action" type="button" groupBarAction>PDF</button>
    </app-cambridge-group-overview>
  `,
})
class OverviewHostComponent {
  public group!: CambridgeGroup;
}

describe('CambridgeGroupOverviewComponent — what the report projects (S-22)', () => {
  it('puts the form in the scrolling area and the bar action on the bottom bar', async () => {
    await TestBed.configureTestingModule({
      imports: [OverviewHostComponent],
      providers: [
        ...translateTestingProviders,
        ...animationsDisabledTestingProviders,
        provideNativeDateAdapter(),
        { provide: LayoutService, useValue: { isDesktop: signal(true), isPhone: signal(false) } },
        { provide: MatBottomSheet, useValue: { open: () => null } },
        { provide: MatDialog, useValue: { open: () => null } },
      ],
    }).compileComponents();

    const result = readCambridgeCsv(YLE_CSV);

    if (!result.ok) {
      throw new Error(result.errorKey);
    }

    const host: ComponentFixture<OverviewHostComponent> = TestBed.createComponent(OverviewHostComponent);
    host.componentInstance.group = new CambridgeGroup('yle.csv', result.students);
    host.detectChanges();

    const element: HTMLElement = host.nativeElement;
    expect(element.querySelector('.detail-scroll .student-form .probe-form')).not.toBeNull();
    expect(element.querySelector('.student-bar .student-actions .probe-action')).not.toBeNull();
    expect(element.querySelector('.student-form .probe-action')).toBeNull();
  });
});
