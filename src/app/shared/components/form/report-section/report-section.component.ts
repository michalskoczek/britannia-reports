import {
  Component,
  computed,
  input,
  linkedSignal,
  Signal,
  WritableSignal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormGroup, Validators } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { map, Observable, startWith, switchMap } from 'rxjs';

let nextId = 0;

/**
 * What the header says about the section's controls. `none` for a section without a required control:
 * "complete" would claim fields were filled in when they are only optional (owner's call, 2026-12-08).
 */
export type ReportSectionStatus = 'complete' | 'missing' | 'none';

/**
 * A collapsible card for one section of a report form: a header button with the title,
 * a status tag (only when the section holds a required control) and, while collapsed, a one-line
 * summary; the projected content below.
 *
 * Collapsing only hides the content, it never destroys it: the controls inside keep their
 * state and their validity, and the form keeps counting them.
 */
@Component({
  selector: 'app-report-section',
  imports: [MatIcon, TranslatePipe],
  templateUrl: './report-section.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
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
   * invalid, so only the required ones can add to it; a section none of whose controls carries
   * `Validators.required` shows no status at all.
   */
  public readonly requiredControls = input<string[]>([]);
  /** Where the section starts; the teacher's toggle wins until this input changes. */
  public readonly expanded = input<boolean>(true);

  protected readonly isExpanded: WritableSignal<boolean> = linkedSignal(() => this.expanded());

  protected readonly contentId: string = `app-report-section-${nextId++}`;

  /** Re-read on every value or status event of the form, not on every change detection pass. */
  private readonly controls: Signal<{ missing: number; hasRequired: boolean }> = toSignal(
    toObservable(computed(() => ({ form: this.form(), names: this.requiredControls() }))).pipe(
      switchMap(({ form, names }) => this.read(form, names))
    ),
    { initialValue: { missing: 0, hasRequired: false } }
  );

  protected readonly missing: Signal<number> = computed(() => this.controls().missing);

  protected readonly status: Signal<ReportSectionStatus> = computed(() => {
    if (!this.controls().hasRequired) {
      return 'none';
    }

    return this.controls().missing > 0 ? 'missing' : 'complete';
  });

  protected toggle(): void {
    this.isExpanded.update((expanded: boolean) => !expanded);
  }

  private read(form: FormGroup, names: string[]): Observable<{ missing: number; hasRequired: boolean }> {
    return form.events.pipe(
      startWith(null),
      map(() => {
        const controls: AbstractControl[] = names
          .map((name: string) => form.get(name))
          .filter((control: AbstractControl | null): control is AbstractControl => control !== null);

        return {
          missing: controls.filter((control: AbstractControl) => control.invalid).length,
          // Read on every event, not once: a validator can be added or removed after the form is built.
          hasRequired: controls.some((control: AbstractControl) => control.hasValidator(Validators.required)),
        };
      })
    );
  }
}
