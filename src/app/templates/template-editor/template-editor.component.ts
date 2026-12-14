import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  Signal,
  signal,
  untracked,
  WritableSignal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatIconButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatIcon } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { merge } from 'rxjs';
import { toCalendarDate, toControlDate } from '../../helper/templates/calendar-date';
import { ReportTemplateOf, ReportTemplateFields, TemplateField } from '../../model/report-template.interface';
import { ButtonComponent } from '../../shared/components/button/button.component';
import { ChipsComponent } from '../../shared/components/form/chips/chips.component';
import {
  ChoiceCardOption,
  ChoiceCardsComponent,
} from '../../shared/components/form/choice-cards/choice-cards.component';
import { DateComponent } from '../../shared/components/form/date/date.component';
import { InputTextComponent } from '../../shared/components/form/input-text/input-text.component';
import { SegmentComponent } from '../../shared/components/form/segment/segment.component';
import { SelectOptions } from '../../shared/components/form/select/select-options';
import { SelectComponent } from '../../shared/components/form/select/select.component';
import { TextareaComponent } from '../../shared/components/form/textarea/textarea.component';
import { ReportType } from '../../shared/enum/report-type.enum';
import {
  BOOK_CARD_LIST,
  BOOK_CARD_TITLE,
  BOOK_CARDS,
  BOOK_FROM_LIST,
  bookMaterialValue,
  OWN_BOOK_TITLE,
  toBookCard,
} from '../../shared/report-book-choice';
import { books, courses, teachers } from '../../shared/select-values';
import { FAILURE_KEYS } from '../template-failure-keys';
import { TEMPLATE_DOMAIN, TEMPLATE_DOMAIN_DEFAULTS } from '../template-domain';
import { TemplatesFailure, TemplatesResult, TemplatesService } from '../templates.service';

/**
 * Only semester templates reach this editor until the other reports get their own (S-14 phases 2
 * and 3); no other kind can be saved before then.
 */
type SemesterTemplate = ReportTemplateOf<'semester'>;

/** Long enough to read one sentence. */
const SNACKBAR_DURATION_MS = 4000;

/** Failures that are about the name, so they are shown under the name field. */
const NAME_FAILURES: readonly TemplatesFailure[] = ['name-required', 'name-too-long', 'name-invalid', 'name-taken'];

/** The name plus the ten domain controls, named as in the semester form. */
type EditorControls = { name: FormControl<string | null> } & Record<TemplateField, FormControl<unknown>>;

/**
 * Edits one saved template: its name and the ten fields a template owns, with the same controls
 * and option lists as the semester form.
 *
 * The controls hold stored values verbatim, apart from `date`, which the date control needs as a
 * `Date` (`toControlDate` in, `toCalendarDate` out). `ownEducationMaterial` changes only when the
 * teacher picks a book card, so a stored `true` or `false` survives a save untouched, and applying
 * an edited template gives the same form state, and the same PDF, as one saved from the form.
 *
 * `form.dirty` always means "differs from the saved template": the editor marks the form pristine
 * whenever its values equal the saved ones again. `UnsavedReportService` decides on exactly that.
 */
@Component({
  selector: 'app-template-editor',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    MatCheckbox,
    MatIcon,
    MatIconButton,
    MatTooltip,
    ButtonComponent,
    ChipsComponent,
    ChoiceCardsComponent,
    DateComponent,
    InputTextComponent,
    SegmentComponent,
    SelectComponent,
    TextareaComponent,
  ],
  templateUrl: './template-editor.component.html',
  styleUrl: './template-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TemplateEditorComponent {
  private readonly templatesService: TemplatesService = inject(TemplatesService);
  private readonly snackBar: MatSnackBar = inject(MatSnackBar);
  private readonly translate: TranslateService = inject(TranslateService);

  public readonly template = input.required<SemesterTemplate>();

  /** Another action of the page is in flight (a delete), so nothing here may start. */
  public readonly busy = input<boolean>(false);

  /** Below 1024 px the editor is a full screen with a back arrow. */
  public readonly showBack = input<boolean>(false);

  public readonly saved = output<SemesterTemplate>();
  public readonly deleteRequested = output<void>();
  public readonly duplicateRequested = output<void>();
  public readonly useRequested = output<void>();
  public readonly backRequested = output<void>();

  public readonly form: FormGroup<EditorControls> = new FormGroup<EditorControls>({
    name: new FormControl<string | null>(null),
    ...(Object.fromEntries(
      TEMPLATE_DOMAIN.map((field: TemplateField) => [field, new FormControl<unknown>(TEMPLATE_DOMAIN_DEFAULTS[field])]),
    ) as Record<TemplateField, FormControl<unknown>>),
  });

  /**
   * The chosen book card, outside `form` for the reason the semester form's `bookChoice` is: a card
   * is not the value the control holds (own materials hold `null`, older templates `true`).
   */
  protected readonly bookChoice: FormControl<string | null> = new FormControl<string | null>(null);

  protected readonly reportTypeOptions: SelectOptions<string>[] = [
    { label: 'semester', value: ReportType.SEMESTER },
    { label: 'firstTrimesterReport', value: ReportType.TRIMESTER },
  ];
  protected readonly bookCards: ChoiceCardOption[] = BOOK_CARDS;
  protected readonly teachers: string[] = teachers;
  protected readonly books: string[] = books;
  protected readonly courses: string[] = courses;

  protected readonly saving: WritableSignal<boolean> = signal(false);

  /** A refused name, as a translate key, shown under the name field until the name changes. */
  protected readonly nameFailureKey: WritableSignal<string | null> = signal<string | null>(null);

  /** What the saved template holds; the yardstick of `changed`. */
  private readonly savedState: WritableSignal<{ name: string; fields: ReportTemplateFields } | null> = signal(null);

  /** The editor's values in stored shape, kept current by `valueChanges`. */
  private readonly current: WritableSignal<{ name: string; fields: ReportTemplateFields } | null> = signal(null);

  /** The editor differs from the saved template. The page reads it for the list's tag. */
  public readonly changed: Signal<boolean> = computed(() => {
    const saved = this.savedState();
    const current = this.current();

    return saved !== null && current !== null && !sameState(saved, current);
  });

  /** The two title fields show under the condition the semester form's `syncBookVisibility` uses. */
  protected readonly showBookTitle: Signal<boolean> = computed(() => {
    const fields: ReportTemplateFields | undefined = this.current()?.fields;

    return fields !== undefined && (fields.studentBookTitle !== null || fields.ownEducationMaterial === BOOK_FROM_LIST);
  });

  protected readonly showOwnTitle: Signal<boolean> = computed(() => {
    const fields: ReportTemplateFields | undefined = this.current()?.fields;

    return (
      fields !== undefined && (fields.ownTitleStudentBook !== null || fields.ownEducationMaterial === OWN_BOOK_TITLE)
    );
  });

  constructor() {
    // A new template, or the same one saved again, starts the editor from its saved values.
    effect(() => {
      const template: SemesterTemplate = this.template();

      untracked(() => this.load(template.name, template.fields));
    });

    merge(this.form.valueChanges, this.bookChoice.valueChanges)
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.track());

    this.form.controls.name.valueChanges
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.nameFailureKey.set(null));
  }

  /**
   * The semester form's book handlers in one place: the card's value goes into
   * `ownEducationMaterial` and the title field that no longer applies is cleared.
   */
  protected onBookChoice(card: string): void {
    const controls: EditorControls = this.form.controls;

    if (card !== BOOK_CARD_LIST) {
      controls.studentBookTitle.setValue(null);
    }

    if (card !== BOOK_CARD_TITLE) {
      controls.ownTitleStudentBook.setValue(null);
    }

    controls.ownEducationMaterial.setValue(bookMaterialValue(card));
  }

  protected discard(): void {
    const saved = this.savedState();

    if (saved !== null) {
      this.load(saved.name, saved.fields);
    }
  }

  protected async save(): Promise<void> {
    const current = this.current();

    if (current === null || !this.changed() || this.saving() || this.busy()) {
      return;
    }

    this.saving.set(true);

    try {
      const result: TemplatesResult<SemesterTemplate> = await this.templatesService.update(this.template().id, {
        kind: 'semester',
        name: current.name,
        fields: current.fields,
      });

      if (!result.ok) {
        if (NAME_FAILURES.includes(result.failure)) {
          this.nameFailureKey.set(FAILURE_KEYS[result.failure]);
        } else {
          this.notify(FAILURE_KEYS[result.failure]);
        }

        return;
      }

      this.load(result.value.name, result.value.fields);
      this.notify('templates.editor.updated');
      this.saved.emit(result.value);
    } finally {
      this.saving.set(false);
    }
  }

  private load(name: string, fields: ReportTemplateFields): void {
    const values: Record<string, unknown> = { name };

    for (const field of TEMPLATE_DOMAIN) {
      values[field] = field === 'date' ? toControlDate(fields[field]) : fields[field];
    }

    this.savedState.set({ name, fields: { ...fields } });
    this.nameFailureKey.set(null);
    this.form.reset(values, { emitEvent: false });
    this.bookChoice.setValue(toBookCard(fields.ownEducationMaterial), { emitEvent: false });
    this.track();
  }

  /** Reads the editor in stored shape, and keeps `form.dirty` equal to `changed`. */
  private track(): void {
    const raw = this.form.getRawValue();
    const fields: Record<string, unknown> = {};

    for (const field of TEMPLATE_DOMAIN) {
      fields[field] = toStored(field, raw[field]);
    }

    this.current.set({ name: raw.name ?? '', fields: fields as unknown as ReportTemplateFields });

    if (this.changed()) {
      this.form.markAsDirty();
    } else {
      this.form.markAsPristine();
    }
  }

  private notify(messageKey: string): void {
    this.snackBar.open(this.translate.instant(messageKey), undefined, { duration: SNACKBAR_DURATION_MS });
  }
}

/**
 * One control's value in stored shape, as the semester form's `toStored` writes it: the date as a
 * calendar date, `ownEducationMaterial` verbatim (`null` is a real value there), and every other
 * empty value as the domain default.
 */
const toStored = (field: TemplateField, value: unknown): unknown => {
  switch (field) {
    case 'date':
      return toCalendarDate(value);
    case 'ownEducationMaterial':
      return value;
    default:
      return value ?? TEMPLATE_DOMAIN_DEFAULTS[field];
  }
};

/**
 * An emptied text field holds `''` and a cleared chip row `[]`, where the saved template may hold
 * `null`. All three mean "nothing", so they compare equal and a typed-then-deleted value is no change.
 */
const blankToNull = (value: unknown): unknown =>
  value === '' || (Array.isArray(value) && value.length === 0) ? null : value;

const sameValue = (a: unknown, b: unknown): boolean => {
  const left: unknown = blankToNull(a);
  const right: unknown = blankToNull(b);

  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((value: unknown, index: number) => value === right[index]);
  }

  return left === right;
};

const sameState = (
  a: { name: string; fields: ReportTemplateFields },
  b: { name: string; fields: ReportTemplateFields },
): boolean =>
  a.name === b.name && TEMPLATE_DOMAIN.every((field: TemplateField) => sameValue(a.fields[field], b.fields[field]));
