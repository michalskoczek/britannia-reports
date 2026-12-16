import { BreakpointObserver } from '@angular/cdk/layout';
import {
  Component,
  computed,
  inject,
  input,
  output,
  Signal,
  signal,
  WritableSignal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { Tab } from '../../../../model/tab.interface';
import { GradeScaleComponent } from '../../../../rating-scale/grade-scale/grade-scale.component';
import { GradeScaleOpener } from '../../../../rating-scale/grade-scale/grade-scale-opener.service';
import { LayoutService, WIDE_QUERY } from '../../../services/layout.service';
import { TabData } from '../../../static-data/tab-data';
import { ReportTypeSheetComponent, ReportTypeSheetData } from './report-type-sheet/report-type-sheet.component';

/**
 * The report types and the grade scale: a side panel from 1024 px (expanded from
 * 1500 px, collapsed to icons below, and either way the teacher can toggle it),
 * a bar with the active type and a bottom sheet below 1024 px. The expanded panel
 * shows the scale itself; collapsed and below 1024 px a button opens it in a dialog.
 *
 * Controlled, like the tab bar it replaced: it marks `activeTabId` and only asks
 * for a switch, so the shell can keep the teacher on a typed report.
 */
@Component({
  selector: 'app-report-nav',
  imports: [MatIcon, MatTooltip, TranslatePipe, GradeScaleComponent],
  templateUrl: './report-nav.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './report-nav.component.scss',
})
export class ReportNavComponent {
  public readonly activeTabId = input.required<string>();

  /** A request to switch, not a fact. Silent for the tab that is already active. */
  public readonly requestTab = output<Tab>();

  /** Below 1024 px: whether the report on screen offers a PDF preview, shown by an icon in the type bar. */
  public readonly previewAvailable = input<boolean>(false);

  /** Below 1024 px: the teacher asked to see the PDF. The shell opens it, inside this click. */
  public readonly openPreview = output<void>();

  protected readonly isDesktop: Signal<boolean> = inject(LayoutService).isDesktop;

  /** Per visit: the width only decides where it starts, nothing remembers the teacher's toggle. */
  protected readonly expanded: WritableSignal<boolean> = signal(inject(BreakpointObserver).isMatched(WIDE_QUERY));

  protected readonly tabs: readonly Tab[] = TabData.tabs;

  protected readonly activeTab: Signal<Tab | undefined> = computed(() =>
    this.tabs.find((tab: Tab) => tab.id === this.activeTabId())
  );

  private readonly bottomSheet: MatBottomSheet = inject(MatBottomSheet);
  private readonly gradeScale: GradeScaleOpener = inject(GradeScaleOpener);

  protected choose(tab: Tab): void {
    if (tab.id !== this.activeTabId()) {
      this.requestTab.emit(tab);
    }
  }

  protected toggle(): void {
    this.expanded.update((expanded: boolean) => !expanded);
  }

  protected openScale(): void {
    this.gradeScale.open();
  }

  protected async openTypes(): Promise<void> {
    const sheetRef = this.bottomSheet.open<ReportTypeSheetComponent, ReportTypeSheetData, Tab>(
      ReportTypeSheetComponent,
      { data: { activeTabId: this.activeTabId() } }
    );
    const chosen: Tab | undefined = await firstValueFrom(sheetRef.afterDismissed());

    if (chosen) {
      this.choose(chosen);
    }
  }
}
