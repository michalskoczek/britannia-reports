import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  output,
  Signal,
  signal,
  TemplateRef,
  viewChild,
  WritableSignal,
} from '@angular/core';
import { MatBottomSheet, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { CambridgeGroup, CambridgeSharedSettings } from '../cambridge-group';
import { CambridgeGroupSettings } from '../../../model/cambridge-import.interface';
import { toNativeDate } from '../../../helper/templates/calendar-date';
import { pluralForm } from '../../../helper/cambridge/group-pdf/plural-form';
import { CambridgeGroupListComponent } from '../cambridge-group-list/cambridge-group-list.component';
import { ButtonComponent } from '../../../shared/components/button/button.component';
import { LayoutService } from '../../../shared/services/layout.service';
import { CambridgeGroupSettingsComponent } from '../cambridge-group-settings/cambridge-group-settings.component';
import {
  CambridgeGroupDownloadComponent,
  CambridgeGroupDownloadData,
} from '../cambridge-group-download/cambridge-group-download.component';

/** One part of the collapsed settings card's line: a shared value, or a field the students disagree on. */
export interface SettingsSummaryPart {
  /** The value as the line shows it, or `null` for a field that differs between students. */
  value: string | null;
  /** A translate key naming the field, shown before the value or "different in the file". */
  label: string;
}

/** The order of the summary line and the names of its fields. */
const SUMMARY_FIELDS: readonly { field: keyof CambridgeGroupSettings; label: string }[] = [
  { field: 'date', label: 'cambridgeGroup.warning.date' },
  { field: 'course', label: 'cambridgeGroup.warning.course' },
  { field: 'teachers', label: 'cambridgeGroup.warning.teacher' },
  { field: 'signature', label: 'cambridgeGroup.warning.signature' },
];

/**
 * The overview of a group read from a CSV file (S-15): a header with the file and the progress, the
 * settings the whole group shares, the list of students with search and filters, and the selected
 * student — their warnings, the report form, which `CambridgeReportComponent` projects in so it stays
 * the one form the shell watches, and a bottom bar with their place, skip / restore, "approve and
 * next" and, from 640 px, their own PDF button, which the report projects into `[groupBarAction]`.
 *
 * S-22: the overview is a frame of the window's height below the pinned top bar. The header and the
 * bottom bar stay; only the student's area (the settings card, the warnings, the form) scrolls, and
 * the list scrolls its rows.
 *
 * From 1024 px the list is a 300 px column beside the student and the shared settings are a card
 * above them, set apart from the student's part (owner, 2026-12-21). Below it the overview shows
 * either the list or the student, with a back arrow, and the shared settings open in a bottom sheet.
 * Both views stay in the DOM: the projected form is hidden, never destroyed. The header's "Generuj N
 * PDF" (an icon below 1024 px) opens the group download (S-16).
 *
 * Below 640 px the teacher can collapse the header and the bottom bar, each on its own, to give their
 * height to the list or the form (S-28).
 */
@Component({
  selector: 'app-cambridge-group-overview',
  imports: [TranslatePipe, MatIcon, ButtonComponent, CambridgeGroupListComponent, CambridgeGroupSettingsComponent],
  templateUrl: './cambridge-group-overview.component.html',
  styleUrl: './cambridge-group-overview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CambridgeGroupOverviewComponent {
  private readonly bottomSheet: MatBottomSheet = inject(MatBottomSheet);
  private readonly dialog: MatDialog = inject(MatDialog);

  public readonly group = input.required<CambridgeGroup>();

  /** The teacher asked to close the group; the report asks before it drops it. */
  public readonly closeGroup = output<void>();

  private readonly layout: LayoutService = inject(LayoutService);
  protected readonly isDesktop: Signal<boolean> = this.layout.isDesktop;
  protected readonly isPhone: Signal<boolean> = this.layout.isPhone;

  /** "Generuj N PDF" in the form the count takes ("Generate 1 PDF", "Generate 2 PDFs"). */
  protected readonly openKey: Signal<string> = computed(
    () => `cambridgeGroup.download.open.${pluralForm(this.group().pdfCount())}`
  );

  /**
   * Below 1024 px: whether the list or the selected student is on screen. Two-way, because the report
   * offers the student's PDF on a phone only while the student shows.
   */
  public readonly view = model<'list' | 'detail'>('list');

  /** Whether the shared-settings card is open (from 1024 px). */
  protected readonly settingsOpen: WritableSignal<boolean> = signal(true);

  /** What the teacher chose for the two bars on a phone; it lasts while the group is open. */
  private readonly headerFolded: WritableSignal<boolean> = signal(false);
  private readonly studentBarFolded: WritableSignal<boolean> = signal(false);

  /** From 640 px both bars are always whole, whatever was chosen on a phone. */
  protected readonly headerCollapsed: Signal<boolean> = computed(() => this.isPhone() && this.headerFolded());
  protected readonly studentBarCollapsed: Signal<boolean> = computed(() => this.isPhone() && this.studentBarFolded());

  /** "Cambridge STARTERS, Cambridge MOVERS" without the "Cambridge " every type starts with. */
  protected readonly examTypes: Signal<string> = computed(() =>
    this.group()
      .examTypes.map((type: string) => type.replace(/^Cambridge /, ''))
      .join(', ')
  );

  /** The selected student's name as the form holds it now, for the divider over their part. */
  protected readonly selectedName: Signal<string> = computed(() => {
    const group: CambridgeGroup = this.group();

    return group.currentReport(group.selectedIndex()).studentName?.trim() || '–';
  });

  /** The collapsed settings card's one line: what the students share, and which fields differ. */
  protected readonly settingsSummary: Signal<SettingsSummaryPart[]> = computed(() => {
    const { settings, differing }: CambridgeSharedSettings = this.group().sharedSettings();

    return SUMMARY_FIELDS.flatMap(({ field, label }): SettingsSummaryPart[] => {
      if (differing.has(field)) {
        return [{ value: null, label }];
      }

      const value: string | null = this.summaryValue(field, settings);

      return value ? [{ value, label }] : [];
    });
  });

  protected readonly progressPercent: Signal<number> = computed(() => {
    const group: CambridgeGroup = this.group();
    const active: number = group.activeCount();

    return active === 0 ? 0 : Math.round((group.counts().reviewed / active) * 100);
  });

  private readonly settingsSheet = viewChild.required<TemplateRef<unknown>>('settingsSheet');
  private sheetRef: MatBottomSheetRef<unknown> | null = null;

  protected choose(index: number): void {
    this.group().select(index);
    this.view.set('detail');
  }

  protected backToList(): void {
    this.view.set('list');
  }

  /** A part as the file names its columns, readable: `Use_of_English` → `Use of English`. */
  protected partName(part: string): string {
    return part.replace(/_/g, ' ');
  }

  protected toggleHeader(): void {
    this.headerFolded.update((folded: boolean) => !folded);
  }

  protected toggleStudentBar(): void {
    this.studentBarFolded.update((folded: boolean) => !folded);
  }

  protected toggleSettings(): void {
    this.settingsOpen.update((open: boolean) => !open);
  }

  protected openSettingsSheet(): void {
    this.sheetRef = this.bottomSheet.open(this.settingsSheet());
    this.sheetRef.afterDismissed().subscribe(() => (this.sheetRef = null));
  }

  protected closeSettingsSheet(): void {
    this.sheetRef?.dismiss();
  }

  private summaryValue(field: keyof CambridgeGroupSettings, settings: CambridgeGroupSettings): string | null {
    if (field === 'date') {
      return toNativeDate(settings.date)?.toLocaleDateString('pl-PL') ?? null;
    }

    if (field === 'teachers') {
      return settings.teachers?.length ? settings.teachers.join(', ') : null;
    }

    return settings[field] || null;
  }

  /** Opens the download of the whole group's PDFs (S-16). */
  protected openDownload(): void {
    this.dialog.open<CambridgeGroupDownloadComponent, CambridgeGroupDownloadData>(CambridgeGroupDownloadComponent, {
      data: { group: this.group() },
      width: '560px',
      maxWidth: 'calc(100vw - 32px)',
      autoFocus: 'dialog',
      ariaLabelledBy: 'cambridge-group-download-title',
    });
  }
}
