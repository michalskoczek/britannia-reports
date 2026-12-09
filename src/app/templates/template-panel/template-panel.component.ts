import {
  Component,
  computed,
  inject,
  input,
  InputSignal,
  OnInit,
  output,
  OutputEmitterRef,
  Signal,
  signal,
  WritableSignal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { ReportTemplate, ReportTemplateFields, TemplateField } from '../../model/report-template.interface';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { SelectComponent } from '../../shared/components/form/select/select.component';
import { SelectOptions } from '../../shared/components/form/select/select-options';
import { ConfirmDialogComponent, ConfirmDialogData } from '../confirm-dialog/confirm-dialog.component';
import { FAILURE_KEYS } from '../template-failure-keys';
import {
  TemplateNameDialogComponent,
  TemplateNameDialogData,
} from '../template-name-dialog/template-name-dialog.component';
import { TemplateApplyDiff, TemplatesFailure, TemplatesResult, TemplatesService } from '../templates.service';

/** The label a field is listed under in the confirmation dialog. */
const fieldLabelKey = (field: TemplateField): string => `templates.fields.${field}`;

/** Long enough to read one sentence, short enough not to sit on the form. */
const SNACKBAR_DURATION_MS = 4000;

/**
 * The teacher-facing surface for report templates (FR-009…FR-012), as the "Szablon" column of a
 * report's context strip: a dropdown that applies a template, and "Save as template", which asks for
 * the name in `TemplateNameDialogComponent`. Deleting a template lives on `/templates` only.
 *
 * Deliberately knows nothing about `SemestrReportComponent.form`. It takes the
 * ten domain values as an input and emits them as an output; the report owns the
 * translation between those values and its 48 controls. That seam is what keeps
 * the frozen form contract and the PDF-fidelity fixtures honest, and it is the
 * one `S-04` reuses for the student picker.
 */
@Component({
  selector: 'app-template-panel',
  templateUrl: './template-panel.component.html',
  styleUrl: './template-panel.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, TranslatePipe, MatIcon, MatTooltip, SelectComponent, ButtonComponent],
})
export class TemplatePanelComponent implements OnInit {
  /**
   * What the report form holds right now — the left-hand side of the FR-011 diff.
   *
   * Read at the moment a template is chosen or saved, never watched. Angular has
   * already run change detection for the keystroke that preceded the click, so
   * the value is current.
   */
  public readonly currentFields: InputSignal<ReportTemplateFields> = input.required<ReportTemplateFields>();

  /**
   * The domain payload the report should write into its form.
   *
   * Emitted only after the teacher has agreed to it — and not at all for an empty
   * template, which US-01 requires to be a no-op.
   */
  public readonly apply: OutputEmitterRef<ReportTemplateFields> = output<ReportTemplateFields>();

  /**
   * The name of the template the report now follows — after an apply the teacher agreed to, and after
   * a save, since the form then holds exactly the saved template. The report shows it in its collapsed
   * context line.
   */
  public readonly appliedName: OutputEmitterRef<string> = output<string>();

  private readonly templatesService: TemplatesService = inject(TemplatesService);
  private readonly dialog: MatDialog = inject(MatDialog);
  private readonly snackBar: MatSnackBar = inject(MatSnackBar);
  private readonly translate: TranslateService = inject(TranslateService);

  /**
   * The dropdown's own control, holding a template id — for the reason the student picker has one:
   * `app-select` writes back only through a bound control, and a dismissed confirmation has to put
   * the dropdown back. Not part of the report's form.
   */
  protected readonly templateControl: FormControl<string | null> = new FormControl<string | null>(null);

  protected readonly templates: Signal<readonly ReportTemplate[]> = this.templatesService.templates;

  /**
   * The templates as `app-select` options — computed so the array reference is stable across
   * change-detection passes (`itemList` is a signal input). The labels are template names, which the
   * select's `translate` pipe returns verbatim, as the picker's student names.
   */
  protected readonly options: Signal<SelectOptions<string>[]> = computed<SelectOptions<string>[]>(() =>
    this.templates().map((template: ReportTemplate) => ({ label: template.name, value: template.id }))
  );

  protected readonly loading: WritableSignal<boolean> = signal(false);

  /**
   * Why the list is not on screen, as a translate key.
   *
   * Rendered inline with a retry rather than in a snackbar: a transient message
   * cannot explain an area that stays empty after it disappears.
   */
  protected readonly loadFailureKey: WritableSignal<string | null> = signal<string | null>(null);

  /** The template the report follows, so a dismissed confirmation can put the dropdown back on it. */
  private appliedId: string | null = null;

  /**
   * The panel only ever mounts inside the shell, which `authGuard` holds until the
   * session stops being `resolving` — so the uid the service needs is already
   * known by the time this runs.
   */
  public ngOnInit(): void {
    void this.reload();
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

  /**
   * Bound to `(optionPicked)`, which fires for the template already shown too (applying it again) and
   * stays silent on a programmatic write — so the revert below cannot re-enter this method and ask
   * the same question again.
   */
  protected async choose(templateId: string | null): Promise<void> {
    const template: ReportTemplate | undefined = this.templates().find(
      (candidate: ReportTemplate) => candidate.id === templateId
    );

    if (template !== undefined && (await this.applyTemplate(template))) {
      this.markApplied(template);

      return;
    }

    // The dropdown says which template the report follows; one the teacher refused, or one that
    // changed nothing, is not that.
    this.templateControl.setValue(this.appliedId, { emitEvent: false });
  }

  /** Opens the name dialog; the save runs inside it, so a refused name keeps it open. */
  protected openSaveDialog(): void {
    this.dialog.open<TemplateNameDialogComponent, TemplateNameDialogData, boolean>(TemplateNameDialogComponent, {
      data: { save: (name: string) => this.save(name) },
      width: '420px',
    });
  }

  /**
   * Saves the report's template fields under `name`; resolves to `null` on success or to the translate
   * key the dialog shows.
   */
  private async save(name: string): Promise<string | null> {
    const nameFailure: TemplatesFailure | null = this.templatesService.validateName(name);

    // Checked here as well as in the service so an unusable name costs a message
    // rather than a round-trip.
    if (nameFailure !== null) {
      return FAILURE_KEYS[nameFailure];
    }

    const result: TemplatesResult<ReportTemplate> = await this.templatesService.save({
      name,
      fields: this.currentFields(),
    });

    if (!result.ok) {
      return FAILURE_KEYS[result.failure];
    }

    this.notify('templates.saved');

    // A save is reachable while the list is not: "Save as template" sits beside
    // the failure block, not inside it. In that state the duplicate-name check has
    // been running against an empty list, so a collision reaches the store and
    // comes back as `permission-denied` — a message with four possible causes,
    // the ambiguity `TemplatesFailure` exists to avoid. Reloading repairs both
    // the display and the next check.
    //
    // Only on the failure path: the service appends the saved template to its
    // cache, so an unconditional reload here would spend a Firestore read per
    // save against the Spark budget for nothing.
    if (this.loadFailureKey() !== null) {
      await this.reload();
    }

    this.templateControl.setValue(result.value.id, { emitEvent: false });
    this.markApplied(result.value);

    return null;
  }

  /** Returns whether the template's fields were emitted. */
  private async applyTemplate(template: ReportTemplate): Promise<boolean> {
    const fields: ReportTemplateFields = template.fields;

    // US-01: an all-defaults template applies as a no-op. Said out loud, because a
    // choice that silently does nothing reads as broken rather than as obedient.
    if (this.templatesService.isEmpty(fields)) {
      this.notify('templates.nothingToApply');

      return false;
    }

    const diff: TemplateApplyDiff = this.templatesService.diff(fields, this.currentFields());

    // Nothing the teacher typed is at stake, so FR-011's prompt would be noise.
    if (diff.overwritten.length === 0 && diff.cleared.length === 0) {
      this.apply.emit(fields);

      return true;
    }

    const confirmed: boolean = await this.confirm({
      titleKey: 'templates.confirmApply.title',
      messageKey: 'templates.confirmApply.message',
      messageParams: { name: template.name },
      itemGroups: [
        { titleKey: 'templates.confirmApply.overwritten', items: diff.overwritten.map(fieldLabelKey) },
        { titleKey: 'templates.confirmApply.cleared', items: diff.cleared.map(fieldLabelKey) },
      ],
      confirmKey: 'templates.confirmApply.confirm',
      cancelKey: 'templates.cancel',
    });

    if (confirmed) {
      this.apply.emit(fields);
    }

    return confirmed;
  }

  private markApplied(template: ReportTemplate): void {
    this.appliedId = template.id;
    this.appliedName.emit(template.name);
  }

  private async confirm(data: ConfirmDialogData): Promise<boolean> {
    const dialogRef: MatDialogRef<ConfirmDialogComponent, boolean> = this.dialog.open<
      ConfirmDialogComponent,
      ConfirmDialogData,
      boolean
    >(ConfirmDialogComponent, { data, width: '480px' });

    // Escape and a backdrop click both close with `undefined`. Only an explicit
    // confirm counts.
    return (await firstValueFrom(dialogRef.afterClosed())) === true;
  }

  /**
   * `instant` rather than `get`, because `MatSnackBar.open` takes a string and not
   * an observable. The bundle is loaded long before a teacher can reach this
   * panel, and a snackbar outlives a language switch by a couple of seconds at
   * most — unlike the dialog, which renders its keys through the pipe.
   *
   * The duration is passed rather than left to Material, whose default is `0` —
   * "never dismiss". An outcome message that has to be clicked away is a nag, and
   * there is no action to offer alongside it.
   */
  private notify(messageKey: string): void {
    this.snackBar.open(this.translate.instant(messageKey), undefined, { duration: SNACKBAR_DURATION_MS });
  }
}
