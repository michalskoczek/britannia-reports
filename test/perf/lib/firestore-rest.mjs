/** The few Firestore and Auth REST calls the performance scripts need, bound to one target. */
import { accessToken } from './targets.mjs';

/** Firestore accepts at most 500 writes in one commit. */
const COMMIT_LIMIT = 500;

/** A plain value in Firestore REST shape. Dates become timestamps. */
export function toFirestoreValue(value) {
  if (value === null) {
    return { nullValue: null };
  }
  if (value instanceof Date) {
    return { timestampValue: value.toISOString() };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(toFirestoreValue) } };
  }

  switch (typeof value) {
    case 'string':
      return { stringValue: value };
    case 'boolean':
      return { booleanValue: value };
    case 'number':
      return Number.isInteger(value) ? { integerValue: `${value}` } : { doubleValue: value };
    case 'object':
      return { mapValue: { fields: toFirestoreFields(value) } };
    default:
      throw new Error(`Cannot store a value of type ${typeof value}.`);
  }
}

export function toFirestoreFields(object) {
  return Object.fromEntries(Object.entries(object).map(([key, value]) => [key, toFirestoreValue(value)]));
}

export class FirestoreRest {
  constructor(target) {
    this.target = target;
    this.token = accessToken(target);
    this.root = `projects/${target.projectId}/databases/(default)/documents`;
  }

  /** The uid behind an address, or an error: the scripts never create an account. */
  async findUid(email) {
    const { users } = await this.request(
      `${this.target.authOrigin}/v1/projects/${this.target.projectId}/accounts:lookup`,
      { email: [email] }
    );

    if (users?.length !== 1) {
      throw new Error(`No account for this address on ${this.target.name}. Sign in to the app with it once first.`);
    }

    return users[0].localId;
  }

  /** Every document of one collection, whatever the number of pages. */
  async list(collectionPath) {
    const documents = [];
    let pageToken = '';

    do {
      const query = new URLSearchParams({ pageSize: '300', ...(pageToken && { pageToken }) });
      const page = await this.request(`${this.target.firestoreOrigin}/v1/${this.root}/${collectionPath}?${query}`);
      documents.push(...(page.documents ?? []));
      pageToken = page.nextPageToken ?? '';
    } while (pageToken);

    return documents;
  }

  /**
   * Creates every document in one commit, so a failure leaves nothing behind. `exists: false` makes
   * an id that is already taken fail the commit instead of overwriting the document.
   */
  async createAll(documents) {
    if (documents.length > COMMIT_LIMIT) {
      throw new Error(`One commit takes at most ${COMMIT_LIMIT} documents, got ${documents.length}.`);
    }

    await this.commit(
      documents.map(({ path, data }) => ({
        update: { name: `${this.root}/${path}`, fields: toFirestoreFields(data) },
        currentDocument: { exists: false },
      }))
    );
  }

  /** Deletes by full resource name, as `list` returned it. */
  async deleteAll(names) {
    for (let start = 0; start < names.length; start += COMMIT_LIMIT) {
      await this.commit(names.slice(start, start + COMMIT_LIMIT).map((name) => ({ delete: name })));
    }
  }

  async commit(writes) {
    await this.request(`${this.target.firestoreOrigin}/v1/${this.root}:commit`, { writes });
  }

  async request(url, body) {
    let response;

    try {
      response = await fetch(url, {
        method: body ? 'POST' : 'GET',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
          // A gcloud user token carries no project of its own; the Auth API refuses it without this.
          ...(this.target.name === 'staging' && { 'x-goog-user-project': this.target.projectId }),
        },
        ...(body && { body: JSON.stringify(body) }),
      });
    } catch (error) {
      throw new Error(`${new URL(url).origin} is not answering (target: ${this.target.name}).`, { cause: error });
    }

    if (!response.ok) {
      throw new Error(`${this.target.name} answered ${response.status}: ${await response.text()}`);
    }

    return response.json();
  }
}
