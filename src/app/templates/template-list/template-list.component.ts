import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  Signal,
  signal,
  viewChild,
  WritableSignal,
} from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { toNativeDate } from '../../helper/templates/calendar-date';
import { filterTemplates } from '../../helper/templates/filter-templates';
import { ReportTemplate } from '../../model/report-template.interface';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { ReportType } from '../../shared/enum/report-type.enum';
import { LayoutService } from '../../shared/services/layout.service';
import { UnsavedCopy, UnsavedReportService } from '../../shell/unsaved-report.service';
import { ConfirmDialogComponent, ConfirmDialogData } from '../confirm-dialog/confirm-dialog.component';
import { TemplateEditorComponent } from '../template-editor/template-editor.component';
import { FAILURE_KEYS } from '../template-failure-keys';
import { TemplatesResult, TemplatesService } from '../templates.service';

/** Long enough to read one sentence, short enough not to sit on the list. */
const SNACKBAR_DURATION_MS = 4000;

/** The leave prompt's wording on this page: what is lost is an edit, not a report. */
export const UNSAVED_TEMPLATE_COPY: UnsavedCopy = {
  titleKey: 'unsavedTemplate.title',
  messageKey: 'unsavedTemplate.message',
  stayKey: 'unsavedTemplate.stay',
  leaveKey: 'unsavedTemplate.leave',
};

/**
 * The Templates section, mounted at `/templates`: a searchable list of the teacher's templates and
 * the editor of the selected one (FR-020).
 *
 * From 1024 px both sit side by side and the first template is selected. Below it the page shows
 * either the list or the editor, which has a back arrow. Leaving an edited template — another
 * template, the back arrow, another section, sign-out — goes through `UnsavedReportService`, where
 * the page registers the editor's form. Templates are still created in the semester report.
 */
@Component({
  selector: 'app-template-list',
  imports: [TranslatePipe, MatIcon, ButtonComponent, TemplateEditorComponent],
  templateUrl: './template-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './template-list.component.scss',
})
export class TemplateListComponent implements OnInit, OnDestroy {
  private readonly templatesService: TemplatesService = inject(TemplatesService);
  private readonly unsaved: UnsavedReportService = inject(UnsavedReportService);
  private readonly dialog: MatDialog = inject(MatDialog);
  private readonly snackBar: MatSnackBar = inject(MatSnackBar);
  private readonly translate: TranslateService = inject(TranslateService);

  protected readonly isDesktop: Signal<boolean> = inject(LayoutService).isDesktop;

  protected readonly templates: Signal<readonly ReportTemplate[]> = this.templatesService.templates;

  protected readonly search: WritableSignal<string> = signal('');

  protected readonly visibleTemplates: Signal<readonly ReportTemplate[]> = computed(() =>
    filterTemplates(this.templates(), this.search()),
  );

  /** The template the teacher chose. `null` before a choice, after the back arrow and after a delete. */
  private readonly selectedId: WritableSignal<string | null> = signal<string | null>(null);

  /** The template in the editor. On a desktop there is always one while the list has any. */
  protected readonly selected: Signal<ReportTemplate | null> = computed(() => {
    const templates: readonly ReportTemplate[] = this.templates();
    const chosen: ReportTemplate | undefined = templates.find(
      (template: ReportTemplate) => template.id === this.selectedId(),
    );

    return chosen ?? (this.isDesktop() ? (templates[0] ?? null) : null);
  });

  private readonly editor: Signal<TemplateEditorComponent | undefined> = viewChild(TemplateEditorComponent);

  /** The edited template differs from its saved version; the list item carries a tag. */
  protected readonly editorChanged: Signal<boolean> = computed(() => this.editor()?.changed() ?? false);

  protected readonly loading: WritableSignal<boolean> = signal(false);

  /** A delete is in flight. The editor's buttons wait for it. */
  protected readonly deleting: WritableSignal<boolean> = signal(false);

  /** Why the list is not on screen, as a translate key. */
  protected readonly loadFailureKey: WritableSignal<string | null> = signal<string | null>(null);

  public ngOnInit(): void {
    this.unsaved.register(() => this.editor()?.form ?? null, UNSAVED_TEMPLATE_COPY);

    // The service cache outlives this route, so a visit alone is no reason to
    // spend another Firestore read. Retry is the explicit refresh.
    if (this.templatesService.hasFreshTemplates()) {
      return;
    }

    void this.reload();
  }

  public ngOnDestroy(): void {
    this.unsaved.clear();
  }

  protected async reload(): Promise<void> {
    this.loading.set(true);
    this.loadFailureKey.set(null);

    try {
      const result: TemplatesResult<readonly ReportTemplate[]> = await this.templatesService.load();

      if (!result.ok) {
        this.loadFailureKey.set(FAILURE_KEYS[result.failure]);
      }
    } finally {
      this.loading.set(false);
    }
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected async choose(template: ReportTemplate): Promise<void> {
    if (template.id === this.selected()?.id || !(await this.unsaved.confirmLeave())) {
      return;
    }

    this.selectedId.set(template.id);
  }

  protected async back(): Promise<void> {
    if (await this.unsaved.confirmLeave()) {
      this.selectedId.set(null);
    }
  }

  /** A rename gives the template a new id; the editor stays on it. */
  protected onSaved(template: ReportTemplate): void {
    this.selectedId.set(template.id);
  }

  protected async remove(template: ReportTemplate): Promise<void> {
    const dialogRef: MatDialogRef<ConfirmDialogComponent, boolean> = this.dialog.open<
      ConfirmDialogComponent,
      ConfirmDialogData,
      boolean
    >(ConfirmDialogComponent, {
      data: {
        titleKey: 'templates.confirmDelete.title',
        messageKey: 'templates.confirmDelete.message',
        messageParams: { name: template.name },
        confirmKey: 'templates.confirmDelete.confirm',
        cancelKey: 'templates.cancel',
        confirmVariant: 'danger',
      },
      width: '480px',
    });

    // Escape and a backdrop click both close with `undefined`. Only an explicit
    // confirm counts.
    if ((await firstValueFrom(dialogRef.afterClosed())) !== true) {
      return;
    }

    this.deleting.set(true);

    try {
      const result: TemplatesResult<void> = await this.templatesService.remove(template.id);

      if (result.ok) {
        this.selectedId.set(null);
      }

      this.notify(result.ok ? 'templates.deleted' : FAILURE_KEYS[result.failure]);
    } finally {
      this.deleting.set(false);
    }
  }

  protected periodKey(template: ReportTemplate): string {
    return template.fields.reportType === ReportType.SEMESTER ? 'semester' : 'firstTrimesterReport';
  }

  protected dateLabel(template: ReportTemplate): string {
    const date: Date | null = toNativeDate(template.fields.date);

    return date === null ? '' : date.toLocaleDateString('pl-PL');
  }

  private notify(messageKey: string): void {
    this.snackBar.open(this.translate.instant(messageKey), undefined, { duration: SNACKBAR_DURATION_MS });
  }
}
