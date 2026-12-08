import { Component, computed, input, linkedSignal, Signal, WritableSignal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormGroup } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { map, Observable, startWith, switchMap } from 'rxjs';

let nextId = 0;

/** What the header says about the section's controls. */
export type ReportSectionStatus = 'complete' | 'missing' | 'empty';

/**
 * A collapsible card for one section of a report form: a header button with the title,
 * a status icon and, while collapsed, a one-line summary; the projected content below.
 *
 * Collapsing only hides the content, it never destroys it: the controls inside keep their
 * state and their validity, and the form keeps counting them.
 */
@Component({
  selector: 'app-report-section',
  imports: [MatIcon, TranslatePipe],
  templateUrl: './report-section.component.html',
  styleUrl: './report-section.component.scss',
})
export class ReportSectionComponent {
  /** A translate key. */
  public readonly title = input.required<string>();
  /** Already translated: shown as given, and only while the section is collapsed. */
  public readonly summary = input<string>('');
  public readonly form = input.required<FormGroup>();
  /**
   * The names of the controls this section holds. The missing count is how many of them are
   * invalid, so only the required ones can add to it; an optional section is filled when any
   * of them holds a value.
   */
  public readonly requiredControls = input<string[]>([]);
  /** Shows "optional" instead of the check mark while none of the controls holds a value. */
  public readonly optional = input<boolean>(false);
  /** Where the section starts; the teacher's toggle wins until this input changes. */
  public readonly expanded = input<boolean>(true);

  protected readonly isExpanded: WritableSignal<boolean> = linkedSignal(() => this.expanded());

  protected readonly contentId: string = `app-report-section-${nextId++}`;

  /** Re-read on every value or status event of the form, not on every change detection pass. */
  private readonly controls: Signal<{ missing: number; filled: boolean }> = toSignal(
    toObservable(computed(() => ({ form: this.form(), names: this.requiredControls() }))).pipe(
      switchMap(({ form, names }) => this.read(form, names)),
    ),
    { initialValue: { missing: 0, filled: false } },
  );

  protected readonly missing: Signal<number> = computed(() => this.controls().missing);

  protected readonly status: Signal<ReportSectionStatus> = computed(() => {
    if (this.controls().missing > 0) {
      return 'missing';
    }

    return this.optional() && !this.controls().filled ? 'empty' : 'complete';
  });

  protected toggle(): void {
    this.isExpanded.update((expanded: boolean) => !expanded);
  }

  private read(form: FormGroup, names: string[]): Observable<{ missing: number; filled: boolean }> {
    return form.events.pipe(
      startWith(null),
      map(() => {
        const controls: AbstractControl[] = names
          .map((name: string) => form.get(name))
          .filter((control: AbstractControl | null): control is AbstractControl => control !== null);

        return {
          missing: controls.filter((control: AbstractControl) => control.invalid).length,
          filled: controls.some((control: AbstractControl) => hasValue(control.value)),
        };
      }),
    );
  }
}

/** `false` counts as empty, so an unticked checkbox does not fill an optional section. */
function hasValue(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.length > 0;
  }

  return value !== null && value !== undefined && value !== '' && value !== false;
}
