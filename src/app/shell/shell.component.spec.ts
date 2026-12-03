import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { TabData } from '../shared/static-data/tab-data';
import { semestrReportTestingProviders } from '../shared/testing/semestr-report-testing';
import { translateTestingProviders } from '../shared/testing/translate-testing';
import { ShellComponent } from './shell.component';
import { UnsavedReportService } from './unsaved-report.service';

/** Real report components and the real dialog: what is checked is that the pieces meet. */
describe('ShellComponent', () => {
  let fixture: ComponentFixture<ShellComponent>;

  const element = (): HTMLElement => fixture.nativeElement;
  const dialog = (): HTMLElement | null => document.querySelector('app-confirm-dialog');
  const nameInput = (): HTMLInputElement =>
    element().querySelector<HTMLInputElement>('app-input-text[formControlName="studentName"] input')!;
  const activeIds = (): string[] =>
    Array.from(element().querySelectorAll('.tab.active')).map((tab: Element) => tab.id);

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
    TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [
        ...translateTestingProviders,
        provideNoopAnimations(),
        provideNativeDateAdapter(),
        ...semestrReportTestingProviders(),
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

    expect(element().querySelector('app-teddy-eddie-table input')).not.toBeNull();

    await openTab('cambridge');

    expect(dialog()).not.toBeNull();

    await answer('cancel');
  });

  it('forgets the report when it is destroyed', async () => {
    await typeName();
    fixture.destroy();

    expect(await TestBed.inject(UnsavedReportService).confirmLeave()).toBeTrue();
    expect(dialog()).toBeNull();
  });
});
