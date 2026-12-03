import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Tab } from '../../../../model/tab.interface';
import { TabData } from '../../../static-data/tab-data';
import { translateTestingProviders } from '../../../testing/translate-testing';
import { TabGroupComponent } from './tab-group.component';

describe('TabGroupComponent', () => {
  let fixture: ComponentFixture<TabGroupComponent>;
  let requested: string[];

  const buttons = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll('.tab'));

  const activeIds = (): string[] =>
    buttons()
      .filter((button: HTMLButtonElement) => button.classList.contains('active'))
      .map((button: HTMLButtonElement) => button.id);

  const [first, second] = TabData.tabs;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TabGroupComponent],
      providers: [...translateTestingProviders],
    });

    requested = [];
    fixture = TestBed.createComponent(TabGroupComponent);
    fixture.componentInstance.clickTabEvent.subscribe((tab: Tab) => requested.push(tab.id));
    fixture.componentRef.setInput('activeTabId', first.id);
    fixture.detectChanges();
  });

  it('marks exactly the tab it was given', () => {
    expect(activeIds()).toEqual([first.id]);

    fixture.componentRef.setInput('activeTabId', second.id);
    fixture.detectChanges();

    expect(activeIds()).toEqual([second.id]);
  });

  it('asks for the clicked tab without marking it', () => {
    buttons()[1].click();
    fixture.detectChanges();

    expect(requested).toEqual([second.id]);
    expect(activeIds()).toEqual([first.id]);
  });

  it('stays silent when the active tab is clicked', () => {
    buttons()[0].click();

    expect(requested).toEqual([]);
  });
});
