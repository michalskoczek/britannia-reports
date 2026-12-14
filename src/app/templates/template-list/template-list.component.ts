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
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { toNativeDate } from '../../helper/templates/calendar-date';
import { filterTemplates, TemplateKindFilter } from '../../helper/templates/filter-templates';
import {
  ReportTemplate,
  ReportTemplateDraftOf,
  ReportTemplateOf,
  TemplateKind,
} from '../../model/report-template.interface';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { ChipsComponent } from '../../shared/components/form/chips/chips.component';
import { SelectOptions } from '../../shared/components/form/select/select-options';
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

/** The kinds in the order the filter chips show them, after "all". */
export const TEMPLATE_KINDS: readonly TemplateKind[] = ['semester', 'year', 'cambridge', 'teddyEddie'];

/** The translate key of a kind's name: the card's type label and its filter chip. */
export const kindLabelKey = (kind: TemplateKindFilter): string => `templates.kinds.${kind}`;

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
 * the page registers the editor's form. The list holds templates of every report kind, each card
 * labelled with its kind, and filter chips narrow it to one kind together with the search. Templates
 * are still created in a report; "Duplicate" copies one here with its kind, and "Use in a new report"
 * hands it to the report of its kind through `ReportTemplateHandoffService`.
 */
@Component({
  selector: 'app-template-list',
  imports: [ReactiveFormsModule, TranslatePipe, MatIcon, ButtonComponent, ChipsComponent, TemplateEditorComponent],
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

  /** Every template, of every kind, sorted by name. */
  protected readonly templates: Signal<readonly ReportTemplate[]> = this.templatesService.templates;

  protected readonly search: WritableSignal<string> = signal('');

  /** The type filter's chips: every kind, then one chip per kind. The labels are translate keys. */
  protected readonly kindOptions: SelectOptions<string>[] = (['all', ...TEMPLATE_KINDS] as TemplateKindFilter[]).map(
    (kind: TemplateKindFilter) => ({ label: kindLabelKey(kind), value: kind }),
  );

  /** The chips' own control, so `app-chips` writes back through a bound control. */
  protected readonly kindControl: FormControl<TemplateKindFilter> = new FormControl<TemplateKindFilter>('all', {
    nonNullable: true,
  });

  protected readonly kindFilter: Signal<TemplateKindFilter> = toSignal(this.kindControl.valueChanges, {
    initialValue: this.kindControl.value,
  });

  protected readonly visibleTemplates: Signal<readonly ReportTemplate[]> = computed(() =>
    filterTemplates(this.templates(), this.search(), this.kindFilter()),
  );

  /**
   * What the list says when nothing is visible: a kind with no templates at all, or a search that
   * matches none of them.
   */
  protected readonly noMatchesKey: Signal<string> = computed(() =>
    this.search().trim() === '' && this.kindFilter() !== 'all' ? 'templates.noneOfKind' : 'templates.noMatches',
  );

  protected readonly kindLabelKey = kindLabelKey;

  /** The template the teacher chose. `null` before a choice, after the back arrow and after a delete. */
  private readonly selectedId: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * The template in the editor. On a desktop there is always one while the list has any. A filter or
   * a search that hides it leaves it open, as no leave prompt has been answered.
   */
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

  /**
   * Copies the saved template under a name the teacher confirms, then opens the copy.
   *
   * The copy is made from the saved fields, never from the editor's form, so it first asks to drop
   * any unsaved edits — the same question as switching to another template.
   */
  protected async duplicate(template: ReportTemplate): Promise<void> {
    if (!(await this.unsaved.confirmLeave())) {
      return;
    }

    this.dialog.open<TemplateNameDialogComponent, TemplateNameDialogData, boolean>(TemplateNameDialogComponent, {
      data: {
        save: (name: string) => this.saveCopy(template, name),
        initialName: this.copyName(template.name),
        titleKey: 'templates.duplicateDialog.title',
        leadKey: `templates.saveDialog.lead.${template.kind}`,
      },
      width: '420px',
    });
  }

  /**
   * Hands the saved template to a new report of its kind. The navigation runs the route's leave
   * prompt; a teacher who stays keeps the editor, and nothing is left waiting.
   */
  protected async use(template: ReportTemplate): Promise<void> {
    this.handoff.request(template.id, template.kind);

    if (!(await this.router.navigateByUrl('/'))) {
      this.handoff.clear();
    }
  }

  /**
   * A card's details after its type label: the period, course and date of a semester template, the
   * course and date of a year-end or Cambridge one, the age and date of a Teddy Eddie one. Only the
   * period is a translate key; the others are stored values, shown as they are.
   */
  protected details(template: ReportTemplate): TemplateDetail[] {
    const date: Date | null = toNativeDate(template.fields.date);
    const dateLabel: string | null = date === null ? null : date.toLocaleDateString('pl-PL');

    switch (template.kind) {
      case 'semester':
        return [
          {
            text: template.fields.reportType === ReportType.SEMESTER ? 'semester' : 'firstTrimesterReport',
            translate: true,
          },
          ...stored([template.fields.course, dateLabel]),
        ];
      case 'teddyEddie':
        return stored([template.fields.age, dateLabel]);
      default:
        return stored([template.fields.course, dateLabel]);
    }
  }

  /**
   * Resolves to `null` after the copy is saved and opened, or to the key the dialog shows. The copy
   * keeps the template's kind, so it belongs to the same report.
   */
  private async saveCopy(template: ReportTemplate, name: string): Promise<string | null> {
    const draft: ReportTemplateDraftOf<TemplateKind> = { kind: template.kind, name, fields: template.fields };
    const result: TemplatesResult<ReportTemplateOf<TemplateKind>> = await this.templatesService.save(draft);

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

/** One detail on a template's card. */
export interface TemplateDetail {
  text: string;
  /** The text is a translate key. */
  translate: boolean;
}

/** Stored values as details; an empty course, age or date is left out. */
const stored = (values: (string | null)[]): TemplateDetail[] =>
  values
    .filter((value: string | null): value is string => value !== null && value !== '')
    .map((text: string) => ({ text, translate: false }));
