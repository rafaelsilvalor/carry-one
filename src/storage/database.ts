// Named after the game because GitHub Pages serves other projects from the same origin.
const databaseName = 'carry-one';
const runsName = 'runs';
const trainingName = 'training';
const indexName = 'by_rules_and_total';

/**
 * What the screen can explain. `blocked` is a browser that denies storage, `full` is no space left and
 * `outdated` is a page still open from before the game that made the database.
 */
export type StorageFailure = 'blocked' | 'full' | 'outdated' | 'failed';

export class StorageError extends Error {
  override name = 'StorageError';

  constructor(
    readonly reason: StorageFailure,
    cause: unknown,
  ) {
    super(`Storage ${reason}`, { cause });
  }
}

export interface Stores {
  /** The Climbs and the Sprints, by id. As the other store, it has the indexes `by_end` and `by_order`. */
  runs: IDBObjectStore;
  /** The same runs in order of scenario id, version, fingerprint, engine version and total. */
  byRulesAndTotal: IDBIndex;
  /** What changes the progress of the Training, by the key from `keyOf`. */
  training: IDBObjectStore;
}

/**
 * Everything `work` does is kept, or nothing is. It resolves only once the data is on the disk, and
 * rejects with a `StorageError`. `work` may only wait for requests: the transaction closes otherwise.
 */
export async function transact<T>(mode: 'readonly' | 'readwrite', work: (stores: Stores) => Promise<T>): Promise<T> {
  try {
    const database = await open();
    try {
      return await within(database.transaction([runsName, trainingName], mode, { durability: 'strict' }), work);
    } finally {
      // An open connection would stop another tab from upgrading the database.
      database.close();
    }
  } catch (error) {
    throw new StorageError(failureOf(error), error);
  }
}

export function resultOf<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function open(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') throw new DOMException('No IndexedDB', 'SecurityError');
  const request = indexedDB.open(databaseName, 3);
  // 3 changes no store: it only brings the Sprints, which a page from before would take for damaged runs.
  // It all happens or none of it, and the stores that already exist stay as they are.
  request.onupgradeneeded = ({ oldVersion }) => {
    if (oldVersion < 1) {
      const rules = ['scenario.id', 'scenario.version', 'scenario.fingerprint', 'engineVersion', 'total'];
      request.result
        .createObjectStore(runsName, { keyPath: 'id' })
        .createIndex(indexName, rules.map((field) => `result.${field}`));
    }
    if (oldVersion < 2) {
      request.result.createObjectStore(trainingName);
      for (const name of [runsName, trainingName]) {
        const store = request.transaction?.objectStore(name);
        store?.createIndex('by_end', 'endedAt');
        store?.createIndex('by_order', 'order');
      }
    }
  };
  return resultOf(request);
}

async function within<T>(transaction: IDBTransaction, work: (stores: Stores) => Promise<T>): Promise<T> {
  const finished = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
  // It is awaited below only when the work succeeds.
  finished.catch(() => undefined);
  try {
    const runs = transaction.objectStore(runsName);
    const training = transaction.objectStore(trainingName);
    const value = await work({ runs, byRulesAndTotal: runs.index(indexName), training });
    // Without waiting for the browser to see that nothing else comes: from here on it does not need the page.
    transaction.commit();
    await finished;
    return value;
  } catch (error) {
    // Without space, the request fails with a vague AbortError and the transaction knows why.
    const cause = transaction.error ?? error;
    try {
      transaction.abort();
    } catch {
      // It had already ended.
    }
    throw cause;
  }
}

function failureOf(error: unknown): StorageFailure {
  switch (error instanceof Error ? error.name : '') {
    case 'QuotaExceededError':
      return 'full';
    // Firefox answers InvalidStateError where it does not allow IndexedDB.
    case 'SecurityError':
    case 'InvalidStateError':
      return 'blocked';
    case 'VersionError':
      return 'outdated';
    default:
      return 'failed';
  }
}
