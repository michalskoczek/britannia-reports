import { Component, inject, OnDestroy, OnInit, Signal, signal, viewChild, WritableSignal } from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { Tab } from '../model/tab.interface';
import { TabData } from '../shared/static-data/tab-data';
import { TabGroupComponent } from '../shared/components/UI/tab-group/tab-group.component';
import { UnsavedReportService } from './unsaved-report.service';

/**
 * The signed-in surface: the four report types behind one tab bar.
 *
 * Owns which report is active. The tab bar only asks for a switch, so a teacher
 * who decides to stay keeps both the report and the marked tab.
 */
@Component({
  selector: 'app-shell',
  templateUrl: './shell.component.html',
  standalone: true,
  imports: [TabGroupComponent, NgComponentOutlet],
})
export class ShellComponent implements OnInit, OnDestroy {
  private readonly unsavedReport: UnsavedReportService = inject(UnsavedReportService);

  /** Every report component exposes a public `form`, so none of them has to know about the prompt. */
  private readonly outlet: Signal<NgComponentOutlet | undefined> = viewChild(NgComponentOutlet);

  protected readonly activeTab: WritableSignal<Tab> = signal(
    TabData.tabs.find((tab: Tab) => tab.defaultActive) ?? TabData.tabs[0],
  );

  public ngOnInit(): void {
    this.unsavedReport.register(() => this.outlet()?.componentInstance?.form ?? null);
  }

  public ngOnDestroy(): void {
    this.unsavedReport.clear();
  }

  protected async requestTab(tab: Tab): Promise<void> {
    if (await this.unsavedReport.confirmLeave()) {
      this.activeTab.set(tab);
    }
  }
}
