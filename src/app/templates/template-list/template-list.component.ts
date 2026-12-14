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
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { toNativeDate } from '../../helper/templates/calendar-date';
import { filterTemplates } from '../../helper/templates/filter-templates';
import { ReportTemplate, ReportTemplateOf, ReportTemplateFields } from '../../model/report-template.interface';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { ReportType } from '../../shared/enum/report-type.enum';
import { LayoutService } from '../../shared/services/layout.service';
import { UnsavedCopy, UnsavedReportService } from '../../shell/unsaved-report.service';
import { ConfirmDialogComponent, ConfirmDialogData } from '../confirm-dialog/confirm-dialog.component';
import { ReportTemplateHandoffService } from '../report-template-handoff.service';
import { TemplateEditorComponent } from '../template-editor/template-editor.component';
import { FAILURE_KEYS } from '../template-failure-keys';
import {
  TemplateNameDialogComponent,
  TemplateNameDialogData,
} from '../template-name-dialog/template-name-dialog.component';
import { TEMPLATE_NAME_MAX_LENGTH, TemplatesResult, TemplatesService } from '../templates.service';

/**
 * Only semester templates reach this list until the other reports get their own (S-14 phases 2
 * and 3); no other kind can be saved before then.
 */
type SemesterTemplate = ReportTemplateOf<'semester'>;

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
 * the page registers the editor's form. Templates are still created in the semester report;
 * "Duplicate" copies one here, and "Use in a new report" hands it to the semester report through
 * `ReportTemplateHandoffService`.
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
  private readonly router: Router = inject(Router);
  private readonly handoff: ReportTemplateHandoffService = inject(ReportTemplateHandoffService);

  protected readonly isDesktop: Signal<boolean> = inject(LayoutService).isDesktop;

  protected readonly templates: Signal<readonly SemesterTemplate[]> = this.templatesService.templatesOf('semester');

  protected readonly search: WritableSignal<string> = signal('');

  protected readonly visibleTemplates: Signal<readonly SemesterTemplate[]> = computed(() =>
    filterTemplates(this.templates(), this.search()),
  );

  /** The template the teacher chose. `null` before a choice, after the back arrow and after a delete. */
  private readonly selectedId: WritableSignal<string | null> = signal<string | null>(null);

  /** The template in the editor. On a desktop there is always one while the list has any. */
  protected readonly selected: Signal<SemesterTemplate | null> = computed(() => {
    const templates: readonly SemesterTemplate[] = this.templates();
    const chosen: SemesterTemplate | undefined = templates.find(
      (template: SemesterTemplate) => template.id === this.selectedId(),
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

  protected async choose(template: SemesterTemplate): Promise<void> {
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
  protected onSaved(template: SemesterTemplate): void {
    this.selectedId.set(template.id);
  }

  protected async remove(template: SemesterTemplate): Promise<void> {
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

  /**
   * Copies the saved template under a name the teacher confirms, then opens the copy.
   *
   * The copy is made from the saved fields, never from the editor's form, so it first asks to drop
   * any unsaved edits — the same question as switching to another template.
   */
  protected async duplicate(template: SemesterTemplate): Promise<void> {
    if (!(await this.unsaved.confirmLeave())) {
      return;
    }

    this.dialog.open<TemplateNameDialogComponent, TemplateNameDialogData, boolean>(TemplateNameDialogComponent, {
      data: {
        save: (name: string) => this.saveCopy(name, template.fields),
        initialName: this.copyName(template.name),
        titleKey: 'templates.duplicateDialog.title',
      },
      width: '420px',
    });
  }

  /**
   * Hands the saved template to a new semester report. The navigation runs the route's leave
   * prompt; a teacher who stays keeps the editor, and nothing is left waiting.
   */
  protected async use(template: SemesterTemplate): Promise<void> {
    this.handoff.request(template.id);

    if (!(await this.router.navigateByUrl('/'))) {
      this.handoff.clear();
    }
  }

  protected periodKey(template: SemesterTemplate): string {
    return template.fields.reportType === ReportType.SEMESTER ? 'semester' : 'firstTrimesterReport';
  }

  protected dateLabel(template: SemesterTemplate): string {
    const date: Date | null = toNativeDate(template.fields.date);

    return date === null ? '' : date.toLocaleDateString('pl-PL');
  }

  /** Resolves to `null` after the copy is saved and opened, or to the key the dialog shows. */
  private async saveCopy(name: string, fields: ReportTemplateFields): Promise<string | null> {
    const result: TemplatesResult<SemesterTemplate> = await this.templatesService.save({
      kind: 'semester',
      name,
      fields,
    });

    if (!result.ok) {
      return FAILURE_KEYS[result.failure];
    }

    this.selectedId.set(result.value.id);
    this.notify('templates.duplicated');

    return null;
  }

  /**
   * "<name> (copy)", with the name shortened so the whole stays within the name limit and the
   * suffix survives — a suggestion cut back to the original name would only be refused as taken.
   */
  private copyName(name: string): string {
    const full: string = this.translate.instant('templates.copyName', { name });
    const overflow: number = full.length - TEMPLATE_NAME_MAX_LENGTH;

    if (overflow <= 0) {
      return full;
    }

    return this.translate.instant('templates.copyName', { name: name.slice(0, name.length - overflow).trimEnd() });
  }

  private notify(messageKey: string): void {
    this.snackBar.open(this.translate.instant(messageKey), undefined, { duration: SNACKBAR_DURATION_MS });
  }
}
