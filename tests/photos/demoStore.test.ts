import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, test } from "vitest";
import { openLocalDb } from "@/lib/demo/localDb";
import { createDemoStore } from "@/lib/demo/demoStore";
import type { Place } from "@/lib/geo/locate";

const YOKOHAMA: Place = { prefCode: "14", prefName: "神奈川県", cityCode: "14100", cityName: "横浜市" };
const NAHA: Place = { prefCode: "47", prefName: "沖縄県", cityCode: "47201", cityName: "那覇市" };

let urls = 0;
const make = () =>
  createDemoStore({
    db: () => openLocalDb(),
    locate: async (lat) => (lat > 30 ? YOKOHAMA : NAHA),
    objectUrl: () => `blob:test/${++urls}`,
  });
const img = (s: string) => new Blob([s], { type: "image/jpeg" });
const add = (store: ReturnType<typeof make>, takenAt: string, coords: { lat: number; lng: number } | null) =>
  store.add({ original: img("o"), filtered: img("f"), filter: "compact", takenAt: new Date(takenAt), coords });

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

test("座標ありは市区町村が判定され、座標なしは場所未設定になる", async () => {
  const store = make();
  expect(await add(store, "2026-12-01T00:00:00Z", { lat: 35.46, lng: 139.62 })).toEqual({ place: YOKOHAMA });
  expect(await add(store, "2026-12-02T00:00:00Z", null)).toEqual({ place: null });
});

test("件数を県別・市別・場所未設定で数える", async () => {
  const store = make();
  await add(store, "2026-12-01T00:00:00Z", { lat: 35.46, lng: 139.62 });
  await add(store, "2026-12-02T00:00:00Z", { lat: 35.47, lng: 139.63 });
  await add(store, "2026-12-03T00:00:00Z", { lat: 26.2, lng: 127.7 });
  await add(store, "2026-12-04T00:00:00Z", null);
  expect(await store.stats()).toEqual({ prefs: { "14": 2, "47": 1 }, cities: { "14100": 2, "47201": 1 }, unlocated: 1 });
});

test("県・市・場所未設定で絞り込み、新しい順に並ぶ。画像はブラウザ内の URL になる", async () => {
  const store = make();
  await add(store, "2026-12-01T00:00:00Z", { lat: 35.46, lng: 139.62 });
  await add(store, "2026-12-05T00:00:00Z", { lat: 35.47, lng: 139.63 });
  await add(store, "2026-12-03T00:00:00Z", { lat: 26.2, lng: 127.7 });
  await add(store, "2026-12-04T00:00:00Z", null);
  const city = await store.listByCity("14100");
  expect(city.map((p) => p.takenAt)).toEqual(["2026-12-05T00:00:00.000Z", "2026-12-01T00:00:00.000Z"]);
  expect(city[0]).toMatchObject({ userName: "ゲスト", cityName: "横浜市", prefName: "神奈川県", filter: "compact" });
  expect(city[0].imageUrl).toMatch(/^blob:/);
  expect(city[0].originalUrl).toMatch(/^blob:/);
  expect(city[0].imageUrl).not.toBe(city[0].originalUrl);
  expect((await store.listByPref("47")).length).toBe(1);
  expect((await store.listUnlocated()).map((p) => p.cityCode)).toEqual([null]);
});

test("同じ写真には同じ画像 URL を返す（開くたびに増やさない）", async () => {
  const store = make();
  await add(store, "2026-12-01T00:00:00Z", { lat: 35.46, lng: 139.62 });
  const a = (await store.listByCity("14100"))[0].imageUrl;
  const b = (await store.listByCity("14100"))[0].imageUrl;
  expect(a).toBe(b);
});

test("場所未設定の写真に場所を設定できる。存在しない写真は null", async () => {
  const store = make();
  await add(store, "2026-12-04T00:00:00Z", null);
  const [p] = await store.listUnlocated();
  expect(await store.setLocation(p.id, 26.2, 127.7)).toEqual({ place: NAHA });
  expect(await store.listUnlocated()).toEqual([]);
  expect((await store.listByCity("47201"))[0]).toMatchObject({ lat: 26.2, lng: 127.7 });
  expect(await store.setLocation("00000000-0000-0000-0000-000000000000", 26.2, 127.7)).toBeNull();
});

test("地図データが読めず判定に失敗しても、写真は場所未設定として保存される", async () => {
  const store = createDemoStore({
    db: () => openLocalDb(),
    locate: async () => { throw new Error("地図データ 14.json が見つかりません"); },
    objectUrl: () => `blob:test/${++urls}`,
  });
  expect(await add(store, "2026-12-01T00:00:00Z", { lat: 35.46, lng: 139.62 })).toEqual({ place: null });
  const [p] = await store.listUnlocated();
  expect(p.lat).toBe(35.46);
  expect(await store.setLocation(p.id, 35.47, 139.63)).toEqual({ place: null });
  expect((await store.listUnlocated())[0].lat).toBe(35.47);
});

test("remove で消え、一覧と件数からも消える。ない写真は false", async () => {
  const store = make();
  await add(store, "2026-12-01T00:00:00Z", { lat: 35.46, lng: 139.62 });
  const [p] = await store.listByCity("14100");
  expect(await store.remove(p.id)).toBe(true);
  expect(await store.listByCity("14100")).toEqual([]);
  expect((await store.stats()).cities).toEqual({});
  expect(await store.remove(p.id)).toBe(false);
});

test("動画つきで保存すると、一覧に videoUrl と長さが出る（写真は null）", async () => {
  const store = make();
  await store.add({ original: img("o"), filtered: img("f"), filter: "clear", takenAt: new Date("2026-12-05T00:00:00Z"), coords: null,
    video: { blob: new Blob(["v"], { type: "video/mp4" }), durationMs: 3000 } });
  await add(store, "2026-12-04T00:00:00Z", null);
  const [v, p] = await store.listUnlocated();
  expect(v.videoUrl).toMatch(/^blob:test\//);
  expect(v.durationMs).toBe(3000);
  expect(p.videoUrl).toBeNull();
  expect(p.durationMs).toBeNull();
});
