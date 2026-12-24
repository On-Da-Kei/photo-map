import type { Place } from "@/lib/geo/locate";

/** デモ版でブラウザ内（IndexedDB）に保存する写真 */
export type LocalPhoto = {
  id: string;
  userName: string;
  filter: string;
  takenAt: string;
  lat: number | null;
  lng: number | null;
  place: Place | null;
  original: Blob;
  filtered: Blob;
  sample: boolean;
  /** 動画のときだけ */
  video?: Blob;
  durationMs?: number;
};

export interface LocalDb {
  all(): Promise<LocalPhoto[]>;
  put(p: LocalPhoto): Promise<void>;
  get(id: string): Promise<LocalPhoto | undefined>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
}

/** IndexedDB が使えない（古い iOS のプライベートブラウズなど） */
export class LocalDbUnavailable extends Error {
  constructor(cause?: unknown) {
    super("この端末ではデモの写真を保存できません。別のブラウザでお試しください。", { cause });
    this.name = "LocalDbUnavailable";
  }
}

/** 書きこみが確定しなかった（多くは端末の空き容量不足） */
export class LocalDbWriteFailed extends Error {
  constructor(cause?: unknown) {
    super("写真を保存できませんでした。端末の空き容量が足りない可能性があります。", { cause });
    this.name = "LocalDbWriteFailed";
  }
}

const DB_NAME = "heisei-photo-map-demo";
const STORE = "photos";

const done = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });

/** 引数なしならブラウザの indexedDB を使う（undefined を明示的に渡すと「ない環境」として扱う） */
export async function openLocalDb(...args: [IDBFactory?]): Promise<LocalDb> {
  const idb = args.length ? args[0] : globalThis.indexedDB;
  if (!idb) throw new LocalDbUnavailable();
  let db: IDBDatabase;
  try {
    const req = idb.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    db = await done(req);
  } catch (e) {
    throw new LocalDbUnavailable(e);
  }
  const store = (mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);
  // 書きこみは、リクエストの成功ではなくトランザクションの確定（complete）を待つ。
  // 容量不足（QuotaExceededError）は確定時の abort として届くため
  const write = (op: (s: IDBObjectStore) => IDBRequest) =>
    new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      op(tx.objectStore(STORE));
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => reject(new LocalDbWriteFailed(tx.error));
    });
  return {
    all: () => done(store("readonly").getAll() as IDBRequest<LocalPhoto[]>),
    get: (id) => done(store("readonly").get(id) as IDBRequest<LocalPhoto | undefined>),
    put: (p) => write((s) => s.put(p)),
    delete: (id) => write((s) => s.delete(id)),
    clear: () => write((s) => s.clear()),
  };
}
