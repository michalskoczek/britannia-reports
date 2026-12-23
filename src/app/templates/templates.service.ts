import { computed, inject, Injectable, Signal, signal, WritableSignal } from '@angular/core';
import { SessionService } from '../auth/session.service';
import { SessionState } from '../model/auth.interface';
import {
  ReportTemplate,
  ReportTemplateDocument,
  ReportTemplateDraftOf,
  ReportTemplateOf,
  TemplateFieldOf,
  TemplateFieldsByKind,
  TemplateKind,
} from '../model/report-template.interface';
import { isTemplateKind, TEMPLATE_DOMAINS, TEMPLATE_SCHEMA_VERSION } from './template-domain';
import { StoredTemplate, TemplatesGateway } from './templates.gateway';

/**
 * Why an operation did not happen.
 *
 * A closed set rather than a Firebase error, so the panel can pick a message
 * without inspecting SDK error codes — and so a new failure mode has to be named
 * here before it can reach the UI as "something went wrong".
 */
export type TemplatesFailure =
  | 'not-signed-in'
  | 'name-required'
  | 'name-too-long'
  | 'name-invalid'
  | 'name-taken'
  | 'not-found'
  | 'permission-denied'
  | 'offline'
  | 'unknown';

/**
 * Outcomes are returned, not thrown.
 *
 * Every call site here is a user action with a message attached to it, and a
 * rejected promise makes "show the right message" the caller's problem to
 * remember. This makes it the compiler's.
 */
export type TemplatesResult<T> = { ok: true; value: T } | { ok: false; failure: TemplatesFailure };

/**
 * What applying a template would do to the fields the teacher already filled.
 *
 * Two lists, because apply writes every domain key including the empty ones:
 * `overwritten` is "this value will be replaced by another value", `cleared` is
 * "this value will go back to the form's default". FR-011 only names the first;
 * the second exists because a template can carry a `null` the teacher did not
 * ask for. Note that a default is not always a blank — `reportType`'s default is
 * `TRIMESTER` — so the dialog wording for `cleared` has to mean "reset", not
 * "emptied".
 */
export interface TemplateApplyDiff<K extends TemplateKind = TemplateKind> {
  overwritten: TemplateFieldOf<K>[];
  cleared: TemplateFieldOf<K>[];
}

/**
 * Separates the kind from the normalized name in a non-semester template's id.
 * Refused inside a name, so a semester id (the bare name key) can never equal a
 * prefixed one.
 */
const KIND_SEPARATOR = '|';

/**
 * Long enough for "Klasa 5B semestr 2 — poziom rozszerzony", short enough that
 * the list stays readable and the document id stays well inside Firestore's
 * 1500-byte limit.
 */
export const TEMPLATE_NAME_MAX_LENGTH = 60;

/**
 * Every decision about report templates: what a name means, whether a template
 * is empty, and what applying one would cost the teacher.
 *
 * The Firebase SDK is not reachable from here — `TemplatesGateway` holds all of
 * it — which is what lets this file be driven with a fake in
 * `templates.service.spec.ts`. `S-01` shipped three defects that a green suite
 * missed because its fakes were more agreeable than Firebase; the spec here
 * models the rejections deliberately.
 */
@Injectable({ providedIn: 'root' })
export class TemplatesService {
  private readonly gateway: TemplatesGateway = inject(TemplatesGateway);
  private readonly session: SessionService = inject(SessionService);

  private readonly loaded: WritableSignal<readonly ReportTemplate[]> = signal<readonly ReportTemplate[]>([]);

  /** Whose list `loaded` holds. `null` before the first successful load. */
  private readonly loadedFor: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * The teacher's templates, as of the last successful `load()`.
   *
   * Gated on the uid it was loaded for. Two teachers using the same browser tab
   * in sequence is unlikely, but a list surviving that transition would leak one
   * teacher's template names into the other's panel and — worse — into the
   * duplicate-name check, which is the one place a stale list produces a wrong
   * *decision* rather than a wrong display.
   */
  public readonly templates: Signal<readonly ReportTemplate[]> = computed<readonly ReportTemplate[]>(() => {
    const uid: string | null = this.currentUid();

    return uid !== null && uid === this.loadedFor() ? this.loaded() : [];
  });

  /** One signal per kind, made once, so every caller of `templatesOf` shares it. */
  private readonly byKind: { readonly [K in TemplateKind]: Signal<readonly ReportTemplateOf<K>[]> } = {
    semester: this.filterKind('semester'),
    year: this.filterKind('year'),
    teddyEddie: this.filterKind('teddyEddie'),
    cambridge: this.filterKind('cambridge'),
  };

  /** The templates of one report kind — what that report's dropdown lists. Sorted by name. */
  public templatesOf<K extends TemplateKind>(kind: K): Signal<readonly ReportTemplateOf<K>[]> {
    return this.byKind[kind];
  }

  /**
   * The uniqueness key and the document id, in one value.
   *
   * Trim, collapse internal whitespace, lowercase — so "Klasa 5" and
   * " klasa  5 " are the same template, which is what a teacher means by "I
   * already have that one".
   */
  public nameKey(name: string): string {
    return name.trim().replace(/\s+/g, ' ').toLowerCase();
  }

  /**
   * The document id of a template of `kind` called `name`.
   *
   * A semester template's id is its name key, as it was before the other kinds
   * existed — which is what keeps every stored semester template valid without a
   * migration. The other kinds prefix the kind, so the same name may exist once
   * per kind.
   */
  public templateId(kind: TemplateKind, name: string): string {
    const key: string = this.nameKey(name);

    return kind === 'semester' ? key : `${kind}${KIND_SEPARATOR}${key}`;
  }

  /**
   * `null` when the name is usable.
   *
   * The last two checks are Firestore document-id constraints rather than product
   * rules. Without them the write fails with an opaque SDK error at the end of a
   * save the teacher has already committed to, instead of a message next to the
   * field they typed.
   */
  public validateName(name: string): TemplatesFailure | null {
    const trimmed: string = name.trim();

    if (trimmed.length === 0) {
      return 'name-required';
    }

    if (trimmed.length > TEMPLATE_NAME_MAX_LENGTH) {
      return 'name-too-long';
    }

    const key: string = this.nameKey(name);

    // `/` splits a Firestore path; `__…` is reserved; `.` and `..` are path
    // segments with a meaning of their own. `|` separates the kind in an id.
    if (key.includes('/') || key.includes(KIND_SEPARATOR) || key.startsWith('__') || key === '.' || key === '..') {
      return 'name-invalid';
    }

    return null;
  }

  /**
   * Whether the cached list already describes the signed-in teacher, so a
   * mounting surface can skip a read. "Loaded, and there are no templates yet"
   * counts as fresh. Mirrors `StudentsService.hasFreshRoster()`.
   */
  public hasFreshTemplates(): boolean {
    const uid: string | null = this.currentUid();

    return uid !== null && uid === this.loadedFor();
  }

  /** Replaces the cached list on success; leaves it untouched on failure. */
  public async load(): Promise<TemplatesResult<readonly ReportTemplate[]>> {
    const uid: string | null = this.currentUid();

    if (uid === null) {
      return { ok: false, failure: 'not-signed-in' };
    }

    let stored: StoredTemplate[];

    try {
      stored = await this.gateway.list(uid);
    } catch (error: unknown) {
      return this.fail('Listing report templates failed', error);
    }

    const templates: readonly ReportTemplate[] = stored
      .map((document: StoredTemplate) => this.toTemplate(document))
      .sort(byName);

    this.loaded.set(templates);
    this.loadedFor.set(uid);

    return { ok: true, value: templates };
  }

  /**
   * Saves a new template, or explains why it did not.
   *
   * The duplicate check reads the cached list rather than querying, which is what
   * makes "that name is taken" a message instead of a failed write. It is not the
   * enforcement: `firestore.rules` denies an update that changes `createdAt`,
   * which a write over an existing id always does, and that covers the
   * two-tabs race this check cannot see.
   */
  public async save<K extends TemplateKind>(
    draft: ReportTemplateDraftOf<K>,
  ): Promise<TemplatesResult<ReportTemplateOf<K>>> {
    const uid: string | null = this.currentUid();

    if (uid === null) {
      return { ok: false, failure: 'not-signed-in' };
    }

    const nameFailure: TemplatesFailure | null = this.validateName(draft.name);

    if (nameFailure !== null) {
      return { ok: false, failure: nameFailure };
    }

    const templateId: string = this.templateId(draft.kind, draft.name);

    // Within one kind only: two reports may each have a template called "Klasa 5".
    if (this.isTaken(draft.kind, templateId)) {
      return { ok: false, failure: 'name-taken' };
    }

    // Normalized on the way out too, so a caller that hands over an object
    // carrying an extra key cannot write one into the document.
    const fields: TemplateFieldsByKind[K] = this.normalizeFields(draft.kind, draft.fields);
    const document: Omit<ReportTemplateDocument, 'createdAt'> = {
      schemaVersion: TEMPLATE_SCHEMA_VERSION,
      kind: draft.kind,
      name: draft.name.trim(),
      nameKey: this.nameKey(draft.name),
      fields,
    };

    try {
      await this.gateway.create(uid, templateId, document);
    } catch (error: unknown) {
      // A `permission-denied` here can also be the two-tabs race — the rule
      // refusing a write over a document this session never saw. Reported as
      // denied rather than taken, because guessing which one it was would need
      // another read to find out.
      return this.fail('Saving a report template failed', error);
    }

    const saved: ReportTemplateOf<K> = {
      id: templateId,
      kind: draft.kind,
      name: document.name,
      fields,
      // The server timestamp is not readable without re-reading the document,
      // and nothing in the UI needs it. It arrives on the next `load()`.
      createdAt: null,
    };

    this.loaded.set([...this.templates(), saved as ReportTemplate].sort(byName));
    this.loadedFor.set(uid);

    return { ok: true, value: saved };
  }

  /**
   * Saves an edited template (FR-020), in place or under a new name.
   *
   * The id is the normalized name (prefixed with the kind outside the semester
   * report), so a name whose key is unchanged — a fixed typo, a different case —
   * is an in-place update, and a new key is a rename:
   * one batch that writes the new id and deletes the old one, keeping
   * `createdAt`. A rename onto a name another cached template of the same kind
   * holds is refused here with a message; the rules refuse the one this list
   * cannot see. The kind is the draft's and never changes on an update.
   *
   * `not-found` means the template is gone, typically deleted in another tab.
   * The rules refuse that update with `permission-denied`, so one read tells it
   * from a real lack of access.
   * It is reported for the in-place path only: a delete in a batch succeeds on a
   * missing document, so a rename of a deleted template recreates it under the
   * new name, which is what the teacher just asked to keep.
   */
  public async update<K extends TemplateKind>(
    templateId: string,
    draft: ReportTemplateDraftOf<K>,
  ): Promise<TemplatesResult<ReportTemplateOf<K>>> {
    const uid: string | null = this.currentUid();

    if (uid === null) {
      return { ok: false, failure: 'not-signed-in' };
    }

    const newId: string = this.templateId(draft.kind, draft.name);
    const nameFailure: TemplatesFailure | null = this.validateName(draft.name);

    // An in-place update keeps an id that already exists, so a name saved
    // before `|` became invalid (a semester template from before S-14) stays
    // editable. Only a new id has to be a valid one.
    if (nameFailure !== null && !(nameFailure === 'name-invalid' && newId === templateId)) {
      return { ok: false, failure: nameFailure };
    }

    const cached: ReportTemplate | undefined = this.templates().find(
      (template: ReportTemplate) => template.id === templateId,
    );
    const fields: TemplateFieldsByKind[K] = this.normalizeFields(draft.kind, draft.fields);
    const changes: Omit<ReportTemplateDocument, 'createdAt'> = {
      schemaVersion: TEMPLATE_SCHEMA_VERSION,
      kind: draft.kind,
      name: draft.name.trim(),
      nameKey: this.nameKey(draft.name),
      fields,
    };
    const createdAt: Date | null = cached?.createdAt ?? null;

    if (newId === templateId) {
      try {
        await this.gateway.update(uid, templateId, changes);
      } catch (error: unknown) {
        const failed: TemplatesResult<ReportTemplateOf<K>> = this.fail('Updating a report template failed', error);

        return !failed.ok && failed.failure === 'permission-denied' && (await this.isGone(uid, templateId))
          ? { ok: false, failure: 'not-found' }
          : failed;
      }
    } else {
      if (this.isTaken(draft.kind, newId)) {
        return { ok: false, failure: 'name-taken' };
      }

      try {
        await this.gateway.rename(uid, templateId, newId, { ...changes, createdAt });
      } catch (error: unknown) {
        // As in `save`, a `permission-denied` here can be a name another tab took.
        return this.fail('Renaming a report template failed', error);
      }
    }

    const saved: ReportTemplateOf<K> = { id: newId, kind: draft.kind, name: changes.name, fields, createdAt };

    this.loaded.set(
      [
        ...this.templates().filter((template: ReportTemplate) => template.id !== templateId),
        saved as ReportTemplate,
      ].sort(byName),
    );
    this.loadedFor.set(uid);

    return { ok: true, value: saved };
  }

  public async remove(templateId: string): Promise<TemplatesResult<void>> {
    const uid: string | null = this.currentUid();

    if (uid === null) {
      return { ok: false, failure: 'not-signed-in' };
    }

    try {
      await this.gateway.remove(uid, templateId);
    } catch (error: unknown) {
      return this.fail('Deleting a report template failed', error);
    }

    this.loaded.set(this.templates().filter((template: ReportTemplate) => template.id !== templateId));

    return { ok: true, value: undefined };
  }

  /**
   * True when every field of the kind's domain still holds the form's default.
   *
   * US-01 requires that applying such a template is a no-op. "Empty" cannot mean
   * "blank" here: `reportType` and the booleans carry defaults rather than
   * blanks, so the comparison is against the kind's defaults in `TEMPLATE_DOMAINS`.
   */
  public isEmpty<K extends TemplateKind>(kind: K, fields: TemplateFieldsByKind[K]): boolean {
    const values: Record<string, unknown> = fields as unknown as Record<string, unknown>;

    return TEMPLATE_DOMAINS[kind].fields.every((field: TemplateFieldOf<K>) =>
      this.isDefault(kind, field, values[field]),
    );
  }

  /** What the FR-011 confirmation dialog lists. Empty lists mean "apply freely". */
  public diff<K extends TemplateKind>(
    kind: K,
    fields: TemplateFieldsByKind[K],
    current: TemplateFieldsByKind[K],
  ): TemplateApplyDiff<K> {
    const overwritten: TemplateFieldOf<K>[] = [];
    const cleared: TemplateFieldOf<K>[] = [];
    const templateValues: Record<string, unknown> = fields as unknown as Record<string, unknown>;
    const currentValues: Record<string, unknown> = current as unknown as Record<string, unknown>;

    for (const field of TEMPLATE_DOMAINS[kind].fields) {
      const currentValue: unknown = currentValues[field];

      // Nothing to lose: the teacher has not filled this one.
      if (this.isDefault(kind, field, currentValue)) {
        continue;
      }

      const templateValue: unknown = templateValues[field];

      if (sameValue(currentValue, templateValue)) {
        continue;
      }

      if (this.isDefault(kind, field, templateValue)) {
        cleared.push(field);
      } else {
        overwritten.push(field);
      }
    }

    return { overwritten, cleared };
  }

  private isDefault<K extends TemplateKind>(kind: K, field: TemplateFieldOf<K>, value: unknown): boolean {
    const defaults: Record<string, unknown> = TEMPLATE_DOMAINS[kind].defaults as unknown as Record<string, unknown>;

    return sameValue(value, defaults[field]);
  }

  /** Whether a cached template of `kind` already holds `templateId`. */
  private isTaken(kind: TemplateKind, templateId: string): boolean {
    return this.templates().some((template: ReportTemplate) => template.kind === kind && template.id === templateId);
  }

  private filterKind<K extends TemplateKind>(kind: K): Signal<readonly ReportTemplateOf<K>[]> {
    // `kind` narrows the union only for a literal, not for a type parameter, hence the cast.
    return computed<readonly ReportTemplateOf<K>[]>(
      () => this.templates().filter((template: ReportTemplate) => template.kind === kind) as ReportTemplateOf<K>[],
    );
  }

  private currentUid(): string | null {
    const state: SessionState = this.session.state();

    return state.status === 'authorized' ? state.uid : null;
  }

  /** False when the read is refused too: then the lack of access is the real reason. */
  private async isGone(uid: string, templateId: string): Promise<boolean> {
    try {
      return !(await this.gateway.exists(uid, templateId));
    } catch {
      return false;
    }
  }

  private fail<T>(message: string, error: unknown): TemplatesResult<T> {
    console.error(message, error);

    return { ok: false, failure: classify(error) };
  }

  /**
   * Reads one stored document tolerantly.
   *
   * The kind comes first: a document without `kind` — every template saved
   * before the other reports had templates — is a semester one, and so is one
   * whose `kind` this app does not know. Then a key the document lacks becomes
   * that key's default and a key the kind's domain does not know is dropped —
   * which is the whole of the forward compatibility `schemaVersion: 1` promises.
   * Values that *are* present are kept verbatim, `ownEducationMaterial`'s
   * string/boolean mix included: coercing it here would change what the PDF
   * prints.
   */
  private toTemplate(stored: StoredTemplate): ReportTemplate {
    const name: unknown = stored.data['name'];
    const storedKind: unknown = stored.data['kind'];
    const kind: TemplateKind = isTemplateKind(storedKind) ? storedKind : 'semester';

    return {
      id: stored.id,
      kind,
      // Falls back to the id — the normalized name, with the kind in front outside
      // the semester report. A listed template with a blank label would be
      // unusable, and unnameable is worse than lowercased.
      name: typeof name === 'string' && name.trim().length > 0 ? name : stored.id,
      fields: this.normalizeFields(kind, stored.data['fields']),
      createdAt: toDate(stored.data['createdAt']),
    } as ReportTemplate;
  }

  private normalizeFields<K extends TemplateKind>(kind: K, raw: unknown): TemplateFieldsByKind[K] {
    const source: Record<string, unknown> = isRecord(raw) ? raw : {};
    const fields: Record<string, unknown> = { ...TEMPLATE_DOMAINS[kind].defaults };

    for (const field of TEMPLATE_DOMAINS[kind].fields) {
      const value: unknown = source[field];

      // `undefined` is the only "absent": a stored `null` is a real value here,
      // and several of these fields default to exactly that.
      if (value !== undefined) {
        // What the stored value's *type* is remains the schema's promise, not
        // something TypeScript can check across a Firestore round-trip.
        fields[field] = value;
      }
    }

    return fields as unknown as TemplateFieldsByKind[K];
  }
}

/** Polish collation, because that is what the names are written in. */
const byName = (a: ReportTemplate, b: ReportTemplate): number => a.name.localeCompare(b.name, 'pl');

/** `teachers` is an array; everything else in every domain is a primitive. */
const sameValue = (a: unknown, b: unknown): boolean => {
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((value: unknown, index: number) => value === b[index])
    );
  }

  return a === b;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Duck-typed rather than `instanceof Timestamp`.
 *
 * Importing the SDK's `Timestamp` here would put `@angular/fire` back inside the
 * service the gateway exists to keep it out of, and would make every fake in the
 * spec construct a real Firestore type to be believed.
 */
const toDate = (value: unknown): Date | null => {
  if (value instanceof Date) {
    return value;
  }

  if (isRecord(value) && typeof value['toDate'] === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }

  return null;
};

/**
 * Firebase error codes arrive either bare (`permission-denied`) or namespaced
 * (`firestore/permission-denied`) depending on which layer raised them.
 */
const classify = (error: unknown): TemplatesFailure => {
  if (!isRecord(error) || typeof error['code'] !== 'string') {
    return 'unknown';
  }

  const code: string = error['code'].split('/').pop() ?? '';

  if (code === 'permission-denied') {
    return 'permission-denied';
  }

  if (code === 'unavailable') {
    return 'offline';
  }

  if (code === 'not-found') {
    return 'not-found';
  }

  return 'unknown';
};
