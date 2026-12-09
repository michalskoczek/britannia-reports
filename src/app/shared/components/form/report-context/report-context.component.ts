import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  Signal,
  viewChild,
  WritableSignal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormGroup } from '@angular/forms';
import { MatIcon } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { map, Observable, startWith, switchMap } from 'rxjs';
import { studentInitials } from '../../../../helper/students/student-initials';

let nextId = 0;

/**
 * The card at the top of a report: who the report is about, which template filled it and which
 * period it covers. Expanded, it holds the projected strip and a collapse button; collapsed, it is one
 * button-line that says the same in short and opens it again.
 *
 * Collapsing only hides the content, it never destroys it — the same rule as `app-report-section`:
 * the controls inside keep their state and their validity, and the form keeps counting them.
 */
@Component({
  selector: 'app-report-context',
  imports: [MatIcon, TranslatePipe],
  templateUrl: './report-context.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './report-context.component.scss',
})
export class ReportContextComponent {
  /** The labels of the collapsed line, already translated; an empty one is left out. */
  public readonly studentName = input<string>('');
  public readonly classLabel = input<string>('');
  public readonly templateName = input<string>('');
  public readonly periodLabel = input<string>('');
  public readonly form = input.required<FormGroup>();
  /** The controls whose invalid count the collapsed line shows instead of the summary. */
  public readonly requiredControls = input<string[]>([]);
  /** Where the card starts; the teacher's toggle wins until this input changes. */
  public readonly expanded = input<boolean>(true);

  protected readonly isExpanded: WritableSignal<boolean> = linkedSignal(() => this.expanded());

  protected readonly contentId: string = `app-report-context-${nextId++}`;

  protected readonly initials: Signal<string> = computed(() => studentInitials(this.studentName()));

  /** Re-read on every value or status event of the form, not on every change detection pass. */
  protected readonly missing: Signal<number> = toSignal(
    toObservable(computed(() => ({ form: this.form(), names: this.requiredControls() }))).pipe(
      switchMap(({ form, names }) => this.countInvalid(form, names))
    ),
    { initialValue: 0 }
  );

  private readonly injector: Injector = inject(Injector);
  private readonly collapseButton: Signal<ElementRef<HTMLButtonElement>> =
    viewChild.required<ElementRef<HTMLButtonElement>>('collapseButton');
  private readonly line: Signal<ElementRef<HTMLButtonElement> | undefined> =
    viewChild<ElementRef<HTMLButtonElement>>('line');

  /**
   * Each of the two buttons disappears when pressed (the collapse button is hidden with the card, the
   * line is removed), so focus moves to the other one; left alone it falls to `<body>` and the next
   * Tab starts again from the top of the page.
   */
  protected toggle(): void {
    this.isExpanded.update((expanded: boolean) => !expanded);

    afterNextRender(() => (this.isExpanded() ? this.collapseButton() : this.line())?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  private countInvalid(form: FormGroup, names: string[]): Observable<number> {
    return form.events.pipe(
      startWith(null),
      map(
        () =>
          names
            .map((name: string) => form.get(name))
            .filter((control: AbstractControl | null): control is AbstractControl => control !== null)
            .filter((control: AbstractControl) => control.invalid).length
      )
    );
  }
}
