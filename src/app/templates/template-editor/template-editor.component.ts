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
import {
  ReportTemplate,
  ReportTemplateDraftOf,
  ReportTemplateOf,
  TemplateFieldOf,
  TemplateFieldsByKind,
  TemplateKind,
} from '../../model/report-template.interface';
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
import { ageTE } from '../../shared/development-path';
import { examsSelect } from '../../shared/exams';
import {
  MATERIAL_CARDS,
  MATERIAL_OWN_TEXT,
  toMaterialChoice,
  toMaterialFlags,
} from '../../shared/report-material-choice';
import { books, courses, teachers } from '../../shared/select-values';
import { FAILURE_KEYS } from '../template-failure-keys';
import { TEMPLATE_DOMAINS } from '../template-domain';
import { TemplatesFailure, TemplatesResult, TemplatesService } from '../templates.service';

/** Long enough to read one sentence. */
const SNACKBAR_DURATION_MS = 4000;

/** Failures that are about the name, so they are shown under the name field. */
const NAME_FAILURES: readonly TemplatesFailure[] = ['name-required', 'name-too-long', 'name-invalid', 'name-taken'];

/** Every control any kind's template owns, named as in that kind's report form. */
type EditorField = { [K in TemplateKind]: TemplateFieldOf<K> }[TemplateKind];

/** The name plus every kind's template controls; only the edited kind's are shown and saved. */
type EditorControls = { name: FormControl<string | null> } & Record<EditorField, FormControl<unknown>>;

/** A template's fields in stored shape, keyed by its kind's domain. */
type StoredFields = Record<string, unknown>;

interface EditorState {
  name: string;
  fields: StoredFields;
}

/** Each control once, in the order the kinds list them. */
const EDITOR_FIELDS: readonly EditorField[] = [
  ...new Set<EditorField>(
    (Object.keys(TEMPLATE_DOMAINS) as TemplateKind[]).flatMap(
      (kind: TemplateKind) => TEMPLATE_DOMAINS[kind].fields as readonly EditorField[],
    ),
  ),
];

/** One kind's template controls. */
const fieldsOf = (kind: TemplateKind): readonly EditorField[] => TEMPLATE_DOMAINS[kind].fields as readonly EditorField[];

/** The value a control of one kind holds in a fresh report form. */
const defaultOf = (kind: TemplateKind, field: EditorField): unknown =>
  (TEMPLATE_DOMAINS[kind].defaults as Readonly<StoredFields>)[field];

/**
 * Edits one saved template of any report kind: its name and the fields that kind's template owns,
 * with the same controls and option lists as that report's form. The kind is the template's and
 * never changes here.
 *
 * The form holds every kind's controls once; the editor shows, compares and saves only the edited
 * kind's. The controls hold stored values verbatim, apart from `date`, which the date control needs
 * as a `Date` (`toControlDate` in, `toCalendarDate` out). `ownEducationMaterial` changes only when
 * the teacher picks a book card, so a stored `true` or `false` survives a save untouched, and the
 * year-end material flags change only on a material card, as in that report; applying an edited
 * template gives the same form state, and the same PDF, as one saved from the form.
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

  public readonly template = input.required<ReportTemplate>();

  /** The edited template's report kind; it decides which controls show. */
  protected readonly kind: Signal<TemplateKind> = computed(() => this.template().kind);

  /** Another action of the page is in flight (a delete), so nothing here may start. */
  public readonly busy = input<boolean>(false);

  /** Below 1024 px the editor is a full screen with a back arrow. */
  public readonly showBack = input<boolean>(false);

  public readonly saved = output<ReportTemplate>();
  public readonly deleteRequested = output<void>();
  public readonly duplicateRequested = output<void>();
  public readonly useRequested = output<void>();
  public readonly backRequested = output<void>();

  public readonly form: FormGroup<EditorControls> = new FormGroup<EditorControls>({
    name: new FormControl<string | null>(null),
    ...(Object.fromEntries(EDITOR_FIELDS.map((field: EditorField) => [field, new FormControl<unknown>(null)])) as Record<
      EditorField,
      FormControl<unknown>
    >),
  });

  /**
   * The chosen book card, outside `form` for the reason the semester and year-end forms' `bookChoice`
   * is: a card is not the value the control holds (own materials hold `null`, older templates `true`).
   */
  protected readonly bookChoice: FormControl<string | null> = new FormControl<string | null>(null);

  /**
   * The chosen material card of a year-end template, outside `form` for the reason the year-end
   * form's `materialChoice` is: one set of cards stands for the two flags the PDF reads.
   */
  protected readonly materialChoice: FormControl<string | null> = new FormControl<string | null>(null);

  protected readonly reportTypeOptions: SelectOptions<string>[] = [
    { label: 'semester', value: ReportType.SEMESTER },
    { label: 'firstTrimesterReport', value: ReportType.TRIMESTER },
  ];
  protected readonly bookCards: ChoiceCardOption[] = BOOK_CARDS;
  protected readonly materialCards: ChoiceCardOption[] = MATERIAL_CARDS;
  protected readonly ages: SelectOptions<string>[] = ageTE;
  /** As the Cambridge form's chips: the value is the full name the PDF prints, the label drops "Cambridge ". */
  protected readonly examTypeOptions: SelectOptions<string>[] = examsSelect.map((exam: string) => ({
    label: exam.replace(/^Cambridge /, ''),
    value: exam,
  }));
  protected readonly teachers: string[] = teachers;
  protected readonly books: string[] = books;
  protected readonly courses: string[] = courses;

  protected readonly saving: WritableSignal<boolean> = signal(false);

  /** A refused name, as a translate key, shown under the name field until the name changes. */
  protected readonly nameFailureKey: WritableSignal<string | null> = signal<string | null>(null);

  /** What the saved template holds; the yardstick of `changed`. */
  private readonly savedState: WritableSignal<EditorState | null> = signal(null);

  /** The editor's values in stored shape, kept current by `valueChanges`. */
  private readonly current: WritableSignal<EditorState | null> = signal(null);

  /** The editor differs from the saved template. The page reads it for the list's tag. */
  public readonly changed: Signal<boolean> = computed(() => {
    const saved = this.savedState();
    const current = this.current();

    return saved !== null && current !== null && !sameState(this.kind(), saved, current);
  });

  /** The two title fields show under the condition the report forms' `syncBookVisibility` uses. */
  protected readonly showBookTitle: Signal<boolean> = computed(() => {
    const fields: StoredFields | undefined = this.current()?.fields;

    return fields !== undefined && (fields['studentBookTitle'] != null || fields['ownEducationMaterial'] === BOOK_FROM_LIST);
  });

  protected readonly showOwnTitle: Signal<boolean> = computed(() => {
    const fields: StoredFields | undefined = this.current()?.fields;

    return (
      fields !== undefined && (fields['ownTitleStudentBook'] != null || fields['ownEducationMaterial'] === OWN_BOOK_TITLE)
    );
  });

  /**
   * The realized-material text shows always in a semester template, and in a year-end one only
   * with the own-text card, as in the year-end form.
   */
  protected readonly showRealizedMaterial: Signal<boolean> = computed(() => {
    const fields: StoredFields | undefined = this.current()?.fields;

    return (
      this.kind() !== 'year' ||
      (fields !== undefined &&
        toMaterialChoice(fields['allMaterialCompleted'], fields['halfMaterialCompleted']) === MATERIAL_OWN_TEXT)
    );
  });

  constructor() {
    // A new template, or the same one saved again, starts the editor from its saved values.
    effect(() => {
      const template: ReportTemplate = this.template();

      untracked(() => this.load(template.name, template.fields as unknown as StoredFields));
    });

    merge(this.form.valueChanges, this.bookChoice.valueChanges)
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.track());

    this.form.controls.name.valueChanges
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.nameFailureKey.set(null));
  }

  /** A material card choice, written into the two flags as the year-end form writes them. */
  protected onMaterialChoice(card: string): void {
    this.form.patchValue(toMaterialFlags(card));
  }

  /**
   * The semester and year-end forms' book handlers in one place: the card's value goes into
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
      // `track` keyed `fields` by this kind's domain, which is that kind's fields type.
      const draft: ReportTemplateDraftOf<TemplateKind> = {
        kind: this.kind(),
        name: current.name,
        fields: current.fields as unknown as TemplateFieldsByKind[TemplateKind],
      };
      const result: TemplatesResult<ReportTemplateOf<TemplateKind>> = await this.templatesService.update(
        this.template().id,
        draft,
      );

      if (!result.ok) {
        if (NAME_FAILURES.includes(result.failure)) {
          this.nameFailureKey.set(FAILURE_KEYS[result.failure]);
        } else {
          this.notify(FAILURE_KEYS[result.failure]);
        }

        return;
      }

      this.load(result.value.name, result.value.fields as unknown as StoredFields);
      this.notify('templates.editor.updated');
      this.saved.emit(result.value as ReportTemplate);
    } finally {
      this.saving.set(false);
    }
  }

  private load(name: string, fields: StoredFields): void {
    const values: Record<string, unknown> = { name };

    for (const field of fieldsOf(this.kind())) {
      values[field] = field === 'date' ? toControlDate(fields[field] as string | null) : fields[field];
    }

    this.savedState.set({ name, fields: { ...fields } });
    this.nameFailureKey.set(null);
    this.form.reset(values, { emitEvent: false });
    this.bookChoice.setValue(toBookCard(fields['ownEducationMaterial']), { emitEvent: false });
    this.materialChoice.setValue(toMaterialChoice(fields['allMaterialCompleted'], fields['halfMaterialCompleted']), {
      emitEvent: false,
    });
    this.track();
  }

  /** Reads the editor in stored shape, and keeps `form.dirty` equal to `changed`. */
  private track(): void {
    const kind: TemplateKind = this.kind();
    const raw = this.form.getRawValue() as Record<string, unknown>;
    const fields: StoredFields = {};

    for (const field of fieldsOf(kind)) {
      fields[field] = toStored(kind, field, raw[field]);
    }

    this.current.set({ name: (raw['name'] as string | null) ?? '', fields });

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
 * One control's value in stored shape, as the report forms' `toStored` writes it: the date as a
 * calendar date, `ownEducationMaterial` verbatim (`null` is a real value there), and every other
 * empty value as that kind's domain default.
 */
const toStored = (kind: TemplateKind, field: EditorField, value: unknown): unknown => {
  switch (field) {
    case 'date':
      return toCalendarDate(value);
    case 'ownEducationMaterial':
      return value;
    default:
      return value ?? defaultOf(kind, field);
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

const sameState = (kind: TemplateKind, a: EditorState, b: EditorState): boolean =>
  a.name === b.name && fieldsOf(kind).every((field: EditorField) => sameValue(a.fields[field], b.fields[field]));
