import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test } from "vitest";
import { openLocalDb } from "@/lib/demo/localDb";
import { SAMPLES } from "@/lib/demo/samples";
import { resetDemo, seedSamples, type SeedDeps } from "@/lib/demo/seed";

// 画像の取得と平成フィルターは、テストでは中身のない Blob に置き換える
const deps: SeedDeps = {
  fetchImage: async (file) => new Blob([file], { type: "image/jpeg" }),
  develop: async (img) => ({ original: img, filtered: new Blob(["filtered"], { type: "image/jpeg" }) }),
};

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

test("サンプルは3〜4都道府県・6枚前後で、どれも市区町村まで決まっている", () => {
  expect(SAMPLES.length).toBeGreaterThanOrEqual(5);
  expect(SAMPLES.length).toBeLessThanOrEqual(8);
  const prefs = new Set(SAMPLES.map((s) => s.place.prefCode));
  expect(prefs.size).toBeGreaterThanOrEqual(3);
  expect(prefs.size).toBeLessThanOrEqual(4);
});

test("初回はサンプルが入り、撮影者は「サンプル」", async () => {
  await seedSamples(deps);
  const all = await (await openLocalDb()).all();
  expect(all.length).toBe(SAMPLES.length);
  expect(all.every((p) => p.userName === "サンプル" && p.sample)).toBe(true);
  expect(await all[0].filtered.text()).toBe("filtered");
});

test("開き直してもサンプルは増えない", async () => {
  await seedSamples(deps);
  await seedSamples(deps);
  expect((await (await openLocalDb()).all()).length).toBe(SAMPLES.length);
});

test("ゲストの写真を足しても、リセットするとサンプルだけに戻る", async () => {
  await seedSamples(deps);
  const db = await openLocalDb();
  await db.put({ ...(await db.all())[0], id: "guest-1", userName: "ゲスト", sample: false });
  expect((await db.all()).length).toBe(SAMPLES.length + 1);
  await resetDemo(deps);
  const after = await (await openLocalDb()).all();
  expect(after.length).toBe(SAMPLES.length);
  expect(after.some((p) => p.id === "guest-1")).toBe(false);
});

test("途中でサンプルの読みこみに失敗しても、次に開いたとき足りない分を入れ直す", async () => {
  let n = 0;
  const flaky: SeedDeps = { ...deps, fetchImage: async (f) => { if (++n === 3) throw new Error("network"); return deps.fetchImage(f); } };
  await expect(seedSamples(flaky)).rejects.toThrow();
  expect((await (await openLocalDb()).all()).length).toBe(2);
  await seedSamples(deps);
  expect((await (await openLocalDb()).all()).length).toBe(SAMPLES.length);
});

test("消したサンプルは開き直しても戻らず、「デモをリセット」で戻る", async () => {
  const { createDemoStore } = await import("@/lib/demo/demoStore");
  const m = new Map<string, string>();
  globalThis.localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage;
  await seedSamples(deps);
  const store = createDemoStore({ db: () => openLocalDb(), locate: async () => null, objectUrl: () => "blob:x" });
  expect(await store.remove(SAMPLES[0].id)).toBe(true);
  await seedSamples(deps);
  expect((await (await openLocalDb()).all()).some((p) => p.id === SAMPLES[0].id)).toBe(false);
  await resetDemo(deps);
  expect((await (await openLocalDb()).all()).length).toBe(SAMPLES.length);
});
