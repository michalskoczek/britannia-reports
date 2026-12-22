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
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { Tab } from '../../../../model/tab.interface';
import { GradeScaleComponent } from '../../../../rating-scale/grade-scale/grade-scale.component';
import { GradeScaleOpener } from '../../../../rating-scale/grade-scale/grade-scale-opener.service';
import { PdfDownload } from '../../../../shell/pdf-download.service';
import { LayoutService, WIDE_QUERY } from '../../../services/layout.service';
import { REPORT_NAV_EXPANDED, UiStateService } from '../../../services/ui-state.service';
import { TabData } from '../../../static-data/tab-data';
import { ReportTypeSheetComponent, ReportTypeSheetData } from './report-type-sheet/report-type-sheet.component';

/** Long enough to read a list of field names. */
const MISSING_DURATION_MS = 6000;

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

  /** On a phone: the report's own "Generuj PDF" as a round button at the end of the bar; `null` for none. */
  public readonly pdfDownload = input<PdfDownload | null>(null);

  /** On a phone: the teacher asked for the PDF, and no required field is missing. */
  public readonly downloadPdf = output<void>();

  private readonly layout: LayoutService = inject(LayoutService);

  protected readonly isDesktop: Signal<boolean> = this.layout.isDesktop;
  protected readonly isPhone: Signal<boolean> = this.layout.isPhone;

  private readonly uiState: UiStateService = inject(UiStateService);

  /**
   * How the teacher left it in this browser (S-21); until they toggle it, the width decides. Written only
   * in `toggle()`, so the 1500 px rule stays live until the teacher chooses.
   */
  protected readonly expanded: WritableSignal<boolean> = signal(
    this.uiState.readFlag(REPORT_NAV_EXPANDED, inject(BreakpointObserver).isMatched(WIDE_QUERY))
  );

  protected readonly tabs: readonly Tab[] = TabData.tabs;

  protected readonly activeTab: Signal<Tab | undefined> = computed(() =>
    this.tabs.find((tab: Tab) => tab.id === this.activeTabId())
  );

  private readonly snackBar: MatSnackBar = inject(MatSnackBar);
  private readonly bottomSheet: MatBottomSheet = inject(MatBottomSheet);
  private readonly gradeScale: GradeScaleOpener = inject(GradeScaleOpener);

  protected choose(tab: Tab): void {
    if (tab.id !== this.activeTabId()) {
      this.requestTab.emit(tab);
    }
  }

  protected toggle(): void {
    this.expanded.update((expanded: boolean) => !expanded);
    this.uiState.writeFlag(REPORT_NAV_EXPANDED, this.expanded());
  }

  protected openScale(): void {
    this.gradeScale.open();
  }

  /**
   * While fields are missing the button is `aria-disabled`, not `disabled`: a disabled button gets no tap,
   * and on a phone the tap is the only way to learn which fields those are.
   */
  protected requestDownload(offer: PdfDownload): void {
    if (offer.disabled) {
      this.snackBar.open(offer.missingMessage, undefined, { duration: MISSING_DURATION_MS });
    } else {
      this.downloadPdf.emit();
    }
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
