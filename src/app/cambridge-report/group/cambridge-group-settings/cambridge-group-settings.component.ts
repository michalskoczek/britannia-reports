import { ChangeDetectionStrategy, Component, computed, effect, input, output, Signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { CambridgeGroup } from '../cambridge-group';
import { CambridgeGroupSettings } from '../../../model/cambridge-import.interface';
import { ButtonComponent } from '../../../shared/components/button/button.component';
import { DateComponent } from '../../../shared/components/form/date/date.component';
import { SelectComponent } from '../../../shared/components/form/select/select.component';
import { ChipsComponent } from '../../../shared/components/form/chips/chips.component';
import { courses, teachers } from '../../../shared/select-values';
import { toCalendarDate, toControlDate } from '../../../helper/templates/calendar-date';

/** The settings form: the four fields every student of a group shares. */
interface SettingsControls {
  date: FormControl<unknown>;
  course: FormControl<string | null>;
  teachers: FormControl<string[] | null>;
  signature: FormControl<string | null>;
}

/**
 * The settings a Cambridge group shares (S-15): date, course, teachers and signature — never the exam
 * type, which each student keeps from the file. The fields show what every student agrees on; a field
 * the students disagree on is empty with "different in the file". "Apply to everyone" writes the set
 * fields into every student, and an empty field leaves each student's own value. The overview shows
 * it as a card from 1024 px and in a bottom sheet below.
 */
@Component({
  selector: 'app-cambridge-group-settings',
  imports: [ReactiveFormsModule, TranslatePipe, ButtonComponent, DateComponent, SelectComponent, ChipsComponent],
  templateUrl: './cambridge-group-settings.component.html',
  styleUrl: './cambridge-group-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CambridgeGroupSettingsComponent {
  public readonly group = input.required<CambridgeGroup>();

  /** The settings were written into every student; the bottom sheet closes on it. */
  public readonly applied = output<void>();

  protected readonly courses: string[] = courses;
  protected readonly teachers: string[] = teachers;

  protected readonly form: FormGroup<SettingsControls> = new FormGroup<SettingsControls>({
    date: new FormControl<unknown>(null),
    course: new FormControl<string | null>(null),
    teachers: new FormControl<string[] | null>(null),
    signature: new FormControl<string | null>(null),
  });

  /** The fields whose value differs between students. */
  protected readonly differing: Signal<ReadonlySet<keyof CambridgeGroupSettings>> = computed(
    () => this.group().sharedSettings().differing
  );

  constructor() {
    // The fields show what the students now share. A field the teacher changed and has not applied yet
    // keeps its value: every switch to another student saves a report and runs this again.
    effect(() => {
      const { settings } = this.group().sharedSettings();

      untracked(() => {
        const { date, course, teachers, signature } = this.form.controls;

        this.show(date, toControlDate(settings.date));
        this.show(course, settings.course);
        this.show(teachers, settings.teachers);
        this.show(signature, settings.signature);
      });
    });
  }

  protected apply(): void {
    const value = this.form.getRawValue();

    // Applied, so the fields follow the students again.
    this.form.markAsPristine();
    this.group().applySettings({
      date: toCalendarDate(value.date),
      course: value.course,
      teachers: value.teachers,
      signature: value.signature,
    });
    this.applied.emit();
  }

  private show<T>(control: FormControl<T | null>, value: T | null): void {
    if (control.pristine) {
      control.reset(value);
    }
  }
}
