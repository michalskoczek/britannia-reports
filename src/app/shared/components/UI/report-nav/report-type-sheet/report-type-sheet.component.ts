import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { Tab } from '../../../../../model/tab.interface';
import { TabData } from '../../../../static-data/tab-data';

export interface ReportTypeSheetData {
  /** `null` when no report is open: the roster's "Write a report". */
  activeTabId: string | null;
}

/**
 * The four report types below 1024 px. Closes with the chosen `Tab`; the nav
 * decides whether that is a request, exactly as for a click in the side panel, and the
 * roster hands its student over to it.
 */
@Component({
  selector: 'app-report-type-sheet',
  imports: [MatIcon, TranslatePipe],
  templateUrl: './report-type-sheet.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './report-type-sheet.component.scss',
})
export class ReportTypeSheetComponent {
  protected readonly activeTabId: string | null = inject<ReportTypeSheetData>(MAT_BOTTOM_SHEET_DATA).activeTabId;
  protected readonly tabs: readonly Tab[] = TabData.tabs;

  private readonly sheetRef: MatBottomSheetRef<ReportTypeSheetComponent, Tab> =
    inject<MatBottomSheetRef<ReportTypeSheetComponent, Tab>>(MatBottomSheetRef);

  protected choose(tab: Tab): void {
    this.sheetRef.dismiss(tab);
  }
}
