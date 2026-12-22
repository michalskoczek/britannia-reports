import {
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  Signal,
  signal,
  viewChild,
  WritableSignal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { NgComponentOutlet } from '@angular/common';
import { Tab } from '../model/tab.interface';
import { TabData } from '../shared/static-data/tab-data';
import { ReportNavComponent } from '../shared/components/UI/report-nav/report-nav.component';
import { UNSAVED_REPORT_COPY, UnsavedCopy, UnsavedReportService } from './unsaved-report.service';
import { ReportStudentHandoffService } from '../students/report-student-handoff.service';
import { ReportTemplateHandoffService } from '../templates/report-template-handoff.service';
import { TemplateKind } from '../model/report-template.interface';
import { PdfPreviewComponent } from '../shared/components/pdf-preview/pdf-preview.component';
import { PDF_PREVIEW_RENDERER, PdfPreviewRenderer } from '../shared/components/pdf-preview/pdf-preview-renderer';
import { LayoutService } from '../shared/services/layout.service';
import { PDF_PREVIEW_COLLAPSED, UiStateService } from '../shared/services/ui-state.service';
import { PdfDownloadService } from './pdf-download.service';
import { PdfPreviewService } from './pdf-preview.service';

/** The tab whose template panel takes a handed-over template of each kind. */
export const TEMPLATE_KIND_TAB_IDS: Readonly<Record<TemplateKind, string>> = {
  semester: 'semester-report',
  year: 'end-of-year-report',
  teddyEddie: 'teddy-eddie-report',
  cambridge: 'cambridge',
};

/**
 * The signed-in surface: the report-type nav, the active report, and the live
 * PDF preview of a report that registers one with `PdfPreviewService` (a column
 * from 1024 px, an icon in the type bar below that opens the PDF in a new tab). On a phone the
 * bar also holds the report's own download, handed over through `PdfDownloadService`.
 *
 * Owns which report is active. The nav only asks for a switch, so a teacher
 * who decides to stay keeps both the report and the marked tab.
 */
@Component({
  selector: 'app-shell',
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReportNavComponent, NgComponentOutlet, PdfPreviewComponent],
})
export class ShellComponent implements OnInit, OnDestroy {
  private readonly unsavedReport: UnsavedReportService = inject(UnsavedReportService);
  private readonly handoff: ReportStudentHandoffService = inject(ReportStudentHandoffService);
  private readonly templateHandoff: ReportTemplateHandoffService = inject(ReportTemplateHandoffService);
  private readonly previewRenderer: PdfPreviewRenderer = inject(PDF_PREVIEW_RENDERER);
  private readonly uiState: UiStateService = inject(UiStateService);

  protected readonly preview: PdfPreviewService = inject(PdfPreviewService);
  protected readonly pdfDownload: PdfDownloadService = inject(PdfDownloadService);
  protected readonly isDesktop: Signal<boolean> = inject(LayoutService).isDesktop;

  /** The column, only from 1024 px: below it nothing renders in the background. */
  protected readonly showPreview: Signal<boolean> = computed(() => this.preview.available() && this.isDesktop());

  /** Closed until the teacher opens it; how they left it is kept in this browser (S-21). */
  protected readonly previewCollapsed: WritableSignal<boolean> = signal(
    this.uiState.readFlag(PDF_PREVIEW_COLLAPSED, true)
  );

  /** Every report component exposes a public `form`, so none of them has to know about the prompt. */
  private readonly outlet: Signal<NgComponentOutlet | undefined> = viewChild(NgComponentOutlet);

  /**
   * The report of a handed-over template's kind, the one chosen on the roster when a student was
   * handed over, the default tab otherwise.
   */
  protected readonly activeTab: WritableSignal<Tab> = signal(this.initialTab());

  /**
   * The report's own leave wording when it offers one (`unsavedCopy`, a signal: an open Cambridge
   * group, S-15), the default otherwise.
   */
  public ngOnInit(): void {
    this.unsavedReport.register(
      () => this.outlet()?.componentInstance?.form ?? null,
      () => {
        const copy: (() => UnsavedCopy | null) | undefined = this.outlet()?.componentInstance?.unsavedCopy;

        return (typeof copy === 'function' ? copy() : null) ?? UNSAVED_REPORT_COPY;
      }
    );
  }

  /** A student or template still waiting here was meant for this visit, not for the next one. */
  public ngOnDestroy(): void {
    this.unsavedReport.clear();
    this.preview.clear();
    this.pdfDownload.clear();
    this.handoff.clear();
    this.templateHandoff.clear();
  }

  /** The preview's own rail and close buttons: the teacher's choice, so it is kept. */
  protected setPreviewCollapsed(collapsed: boolean): void {
    this.previewCollapsed.set(collapsed);
    this.uiState.writeFlag(PDF_PREVIEW_COLLAPSED, collapsed);
  }

  protected async requestTab(tab: Tab): Promise<void> {
    if (await this.unsavedReport.confirmLeave()) {
      this.activeTab.set(tab);
    }
  }

  /**
   * Below 1024 px: a snapshot of the PDF in a new tab, not a live view. Called inside the tap, so the
   * window opens before rendering and popup blockers allow it. A blocked popup has nothing to show here.
   */
  protected openPreview(): void {
    const definition: unknown | null = this.preview.definition();

    if (definition !== null) {
      this.previewRenderer.open(definition).catch(() => undefined);
    }
  }

  private initialTab(): Tab {
    const templateKind: TemplateKind | null = this.templateHandoff.kind();
    const preferredId: string | null =
      templateKind !== null ? TEMPLATE_KIND_TAB_IDS[templateKind] : this.handoff.reportId();
    const preferred: Tab | undefined =
      preferredId !== null
        ? TabData.tabs.find((tab: Tab) => tab.id === preferredId)
        : TabData.tabs.find((tab: Tab) => tab.defaultActive);

    return preferred ?? TabData.tabs[0];
  }
}
