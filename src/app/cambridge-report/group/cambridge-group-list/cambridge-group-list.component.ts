import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { CambridgeGroup, CambridgeGroupFilter, CambridgeGroupRow, CambridgeStudentStatus } from '../cambridge-group';

/** The list's filters, in the order the buttons show them. */
const FILTERS: readonly CambridgeGroupFilter[] = ['all', 'toReview', 'reviewed'];

/** The status icon of a list row. */
const STATUS_ICONS: Readonly<Record<CambridgeStudentStatus, string>> = {
  toReview: 'radio_button_unchecked',
  reviewed: 'check_circle',
  skipped: 'block',
};

/**
 * The students of a Cambridge group (S-15): search (ignoring case and Polish diacritics), the filters
 * All / To review / Reviewed with their counts, and one row per student — number, name, scores, a
 * warning mark, the status; a skipped student is struck through. The search and the filter live on
 * the group, so they survive switching between the list and the student below 1024 px.
 */
@Component({
  selector: 'app-cambridge-group-list',
  imports: [TranslatePipe, MatIcon],
  templateUrl: './cambridge-group-list.component.html',
  styleUrl: './cambridge-group-list.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CambridgeGroupListComponent {
  public readonly group = input.required<CambridgeGroup>();

  /** The index, in the file, of the student the teacher picked. */
  public readonly chosen = output<number>();

  protected readonly filters: readonly CambridgeGroupFilter[] = FILTERS;
  protected readonly statusIcons = STATUS_ICONS;

  protected onSearch(event: Event): void {
    this.group().search.set((event.target as HTMLInputElement).value);
  }

  protected setFilter(filter: CambridgeGroupFilter): void {
    this.group().filter.set(filter);
  }

  /** The scores of a row, joined; an unmarked part shows as a dash, never as 0. */
  protected scoresOf(row: CambridgeGroupRow): string {
    return row.scores.map((score: number | null) => (score === null ? '–' : `${score}%`)).join(' · ');
  }
}
