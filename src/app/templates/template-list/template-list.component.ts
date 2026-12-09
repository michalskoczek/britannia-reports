import { Component, inject, OnInit, Signal, signal, WritableSignal, ChangeDetectionStrategy } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { ReportTemplate } from '../../model/report-template.interface';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { ConfirmDialogComponent, ConfirmDialogData } from '../confirm-dialog/confirm-dialog.component';
import { FAILURE_KEYS } from '../template-failure-keys';
import { TemplatesResult, TemplatesService } from '../templates.service';

/** Long enough to read one sentence, short enough not to sit on the list. */
const SNACKBAR_DURATION_MS = 4000;

/**
 * The Templates section, mounted at `/templates`: list and delete.
 *
 * Templates are still created and applied in the semester report
 * (`TemplatePanelComponent`); S-13 brings the rest here.
 */
@Component({
  selector: 'app-template-list',
  imports: [TranslatePipe, ButtonComponent],
  templateUrl: './template-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './template-list.component.scss',
})
export class TemplateListComponent implements OnInit {
  private readonly templatesService: TemplatesService = inject(TemplatesService);
  private readonly dialog: MatDialog = inject(MatDialog);
  private readonly snackBar: MatSnackBar = inject(MatSnackBar);
  private readonly translate: TranslateService = inject(TranslateService);

  protected readonly templates: Signal<readonly ReportTemplate[]> = this.templatesService.templates;

  protected readonly loading: WritableSignal<boolean> = signal(false);

  /** The template a delete is in flight for. Every Delete button waits for it. */
  protected readonly deletingId: WritableSignal<string | null> = signal<string | null>(null);

  /** Why the list is not on screen, as a translate key. */
  protected readonly loadFailureKey: WritableSignal<string | null> = signal<string | null>(null);

  public ngOnInit(): void {
    // The service cache outlives this route, so a visit alone is no reason to
    // spend another Firestore read. Retry is the explicit refresh.
    if (this.templatesService.hasFreshTemplates()) {
      return;
    }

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

    this.deletingId.set(template.id);

    try {
      const result: TemplatesResult<void> = await this.templatesService.remove(template.id);

      this.notify(result.ok ? 'templates.deleted' : FAILURE_KEYS[result.failure]);
    } finally {
      this.deletingId.set(null);
    }
  }

  private notify(messageKey: string): void {
    this.snackBar.open(this.translate.instant(messageKey), undefined, { duration: SNACKBAR_DURATION_MS });
  }
}
