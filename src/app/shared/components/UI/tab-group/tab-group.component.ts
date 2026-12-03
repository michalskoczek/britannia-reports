import { Component, input, output } from '@angular/core';
import { Tab } from '../../../../model/tab.interface';
import { TranslatePipe } from '@ngx-translate/core';
import { TabData } from '../../../static-data/tab-data';
import { NgClass } from '@angular/common';

/**
 * The report type bar. Controlled: it marks `activeTabId` and announces a click,
 * and the parent decides whether the switch happens.
 */
@Component({
  selector: 'app-tab-group',
  imports: [TranslatePipe, NgClass],
  standalone: true,
  templateUrl: './tab-group.component.html',
  styleUrl: './tab-group.component.scss',
})
export class TabGroupComponent {
  public readonly activeTabId = input.required<string>();

  /** A request to switch, not a fact. Silent for the tab that is already active. */
  public readonly clickTabEvent = output<Tab>();

  protected readonly tabs: readonly Tab[] = TabData.tabs;

  protected onClick(tab: Tab): void {
    if (tab.id !== this.activeTabId()) {
      this.clickTabEvent.emit(tab);
    }
  }
}
