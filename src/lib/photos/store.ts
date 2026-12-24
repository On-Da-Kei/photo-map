import type { Place } from "@/lib/geo/locate";
import type { PhotoDTO } from "@/lib/photos/repo";
import { IS_DEMO } from "@/lib/demo/flag";
import { apiStore } from "./apiStore";
import { createDemoStore } from "@/lib/demo/demoStore";
import { openLocalDb, type LocalDb } from "@/lib/demo/localDb";
import { locateClient } from "@/lib/geo/locateClient";

export type Stats = { prefs: Record<string, number>; cities: Record<string, number>; unlocated: number };
/** 動画のときは video を付け、original / filtered は表紙の画像にする */
export type NewPhoto = {
  original: Blob; filtered: Blob; filter: string; takenAt: Date; coords: { lat: number; lng: number } | null;
  video?: { blob: Blob; durationMs: number };
};

/** 写真の保存先の窓口。家族用はサーバー（API）、デモ版はブラウザ内（IndexedDB） */
export interface PhotoStore {
  stats(): Promise<Stats>;
  listByPref(prefCode: string): Promise<PhotoDTO[]>;
  listByCity(cityCode: string): Promise<PhotoDTO[]>;
  listUnlocated(): Promise<PhotoDTO[]>;
  add(p: NewPhoto): Promise<{ place: Place | null }>;
  /** null = 保存できなかった */
  setLocation(id: string, lat: number, lng: number): Promise<{ place: Place | null } | null>;
  /** false = 消せなかった（もうない・通信できない） */
  remove(id: string): Promise<boolean>;
}

let demoDb: Promise<LocalDb> | null = null;
let store: PhotoStore | null = null;

/** ビルド時の設定で決まった保存先を返す（画面の中で切り替えることはない） */
export function getPhotoStore(): PhotoStore {
  if (!store) {
    store = IS_DEMO
      ? createDemoStore({
          db: () => (demoDb ??= openLocalDb().catch((e) => { demoDb = null; throw e; })),
          locate: locateClient,
          objectUrl: (b) => URL.createObjectURL(b),
        })
      : apiStore;
  }
  return store;
}
