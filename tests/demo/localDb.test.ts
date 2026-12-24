import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test } from "vitest";
import { LocalDbUnavailable, openLocalDb, type LocalPhoto } from "@/lib/demo/localDb";

const photo = (id: string, over: Partial<LocalPhoto> = {}): LocalPhoto => ({
  id, userName: "ゲスト", filter: "compact", takenAt: "2026-12-24T03:00:00.000Z", lat: null, lng: null, place: null,
  original: new Blob(["orig-" + id], { type: "image/jpeg" }), filtered: new Blob(["filt-" + id], { type: "image/jpeg" }),
  sample: false, ...over,
});

beforeEach(() => {
  // テストごとにまっさらな IndexedDB にする
  globalThis.indexedDB = new IDBFactory();
});

test("保存した写真を一覧と1件取得で読み出せる（画像の中身も同じ）", async () => {
  const db = await openLocalDb();
  await db.put(photo("a"));
  await db.put(photo("b", { sample: true }));
  const all = await db.all();
  expect(all.map((p) => p.id).sort()).toEqual(["a", "b"]);
  const a = await db.get("a");
  expect(await a!.filtered.text()).toBe("filt-a");
  expect(await a!.original.text()).toBe("orig-a");
  expect(await db.get("zzz")).toBeUndefined();
});

test("clear で空になる", async () => {
  const db = await openLocalDb();
  await db.put(photo("a"));
  await db.clear();
  expect(await db.all()).toEqual([]);
});

test("IndexedDB がない環境では LocalDbUnavailable を投げる", async () => {
  await expect(openLocalDb(undefined as unknown as IDBFactory)).rejects.toBeInstanceOf(LocalDbUnavailable);
});

test("書きこみが確定前に取り消されたら（容量不足など）、保存できなかったとエラーにする", async () => {
  const db = await openLocalDb();
  const proto = (await import("fake-indexeddb")).IDBObjectStore.prototype;
  const orig = proto.put;
  proto.put = function (this: IDBObjectStore, ...a: Parameters<IDBObjectStore["put"]>) {
    const req = orig.apply(this, a);
    req.addEventListener("success", () => this.transaction.abort());
    return req;
  };
  try {
    await expect(db.put(photo("q"))).rejects.toThrow("端末の空き容量");
  } finally {
    proto.put = orig;
  }
  expect(await db.get("q")).toBeUndefined();
});

test("delete で1件だけ消える", async () => {
  const db = await openLocalDb();
  await db.put(photo("a"));
  await db.put(photo("b"));
  await db.delete("a");
  expect((await db.all()).map((p) => p.id)).toEqual(["b"]);
});
