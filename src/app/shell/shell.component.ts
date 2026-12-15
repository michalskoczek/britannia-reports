import {
  Component,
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

/** The tab whose picker takes a student handed over from the roster. */
const SEMESTER_TAB_ID = 'semester-report';

/** The tab whose template panel takes a handed-over template of each kind. */
export const TEMPLATE_KIND_TAB_IDS: Readonly<Record<TemplateKind, string>> = {
  semester: SEMESTER_TAB_ID,
  year: 'end-of-year-report',
  teddyEddie: 'teddy-eddie-report',
  cambridge: 'cambridge',
};

/**
 * The signed-in surface: the report-type nav, the active report, and an empty
 * area kept for the live PDF preview.
 *
 * Owns which report is active. The nav only asks for a switch, so a teacher
 * who decides to stay keeps both the report and the marked tab.
 */
@Component({
  selector: 'app-shell',
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReportNavComponent, NgComponentOutlet],
})
export class ShellComponent implements OnInit, OnDestroy {
  private readonly unsavedReport: UnsavedReportService = inject(UnsavedReportService);
  private readonly handoff: ReportStudentHandoffService = inject(ReportStudentHandoffService);
  private readonly templateHandoff: ReportTemplateHandoffService = inject(ReportTemplateHandoffService);

  /** Every report component exposes a public `form`, so none of them has to know about the prompt. */
  private readonly outlet: Signal<NgComponentOutlet | undefined> = viewChild(NgComponentOutlet);

  /**
   * The report of a handed-over template's kind, the semester report when a student was handed over,
   * the default tab otherwise.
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
    this.handoff.clear();
    this.templateHandoff.clear();
  }

  protected async requestTab(tab: Tab): Promise<void> {
    if (await this.unsavedReport.confirmLeave()) {
      this.activeTab.set(tab);
    }
  }

  private initialTab(): Tab {
    const templateKind: TemplateKind | null = this.templateHandoff.kind();
    const preferredId: string | null =
      templateKind !== null
        ? TEMPLATE_KIND_TAB_IDS[templateKind]
        : this.handoff.studentId() !== null
          ? SEMESTER_TAB_ID
          : null;
    const preferred: Tab | undefined =
      preferredId !== null
        ? TabData.tabs.find((tab: Tab) => tab.id === preferredId)
        : TabData.tabs.find((tab: Tab) => tab.defaultActive);

    return preferred ?? TabData.tabs[0];
  }
}
