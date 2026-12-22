/**
 * The report date of one form: a date the teacher has not filled in is today's date, never the
 * 01.01.1970 that `new Date(null)` gives (#163).
 *
 * The form opens with today's date already in the field, and that date is the app's, not the
 * teacher's: it must not be stored in a template or in a Cambridge group. It is recognised by object
 * identity, not by its value, so a date chosen in the calendar or brought by a template counts as
 * chosen even when it is today.
 */
export class ReportDate {
  private prefilled: Date | null = null;

  constructor(private readonly today: () => Date) {}

  /** Today's date for the control, remembered as the one the app put there. */
  public prefill(): Date {
    this.prefilled = this.today();

    return this.prefilled;
  }

  /** `date`, or today's date for the control when there is none. */
  public orPrefill(date: Date | null): Date {
    return date ?? this.prefill();
  }

  /** The control's value, or `null` while it still holds the date the app put there. */
  public chosen(value: unknown): unknown {
    return value === this.prefilled ? null : value;
  }

  /** The date as the PDF prints it; today's when the field is empty. */
  public print(value: unknown): string {
    const date: Date = value ? new Date(value as Date) : this.today();

    return date.toLocaleDateString('pl-PL');
  }
}
