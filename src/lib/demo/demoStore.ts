import type { Place } from "@/lib/geo/locate";
import type { PhotoDTO } from "@/lib/photos/repo";
import type { PhotoStore, Stats } from "@/lib/photos/store";
import type { LocalDb, LocalPhoto } from "./localDb";
import { markSampleDeleted } from "./deletedSamples";

type Deps = {
  db: () => Promise<LocalDb>;
  locate: (lat: number, lng: number) => Promise<Place | null>;
  objectUrl: (b: Blob) => string;
};

export const GUEST_NAME = "ゲスト";

/** デモ版：写真も判定もブラウザの中だけで完結させる */
export function createDemoStore({ db, locate, objectUrl }: Deps): PhotoStore {
  // 同じ写真に毎回新しい blob: URL を作るとメモリが増え続けるので、写真ごとに1回だけ作る
  const urls = new Map<string, { image: string; original: string; video: string | null }>();
  const toDTO = (p: LocalPhoto): PhotoDTO => {
    let u = urls.get(p.id);
    if (!u) urls.set(p.id, (u = { image: objectUrl(p.filtered), original: objectUrl(p.original), video: p.video ? objectUrl(p.video) : null }));
    return {
      id: p.id, userName: p.userName, filter: p.filter, takenAt: p.takenAt, lat: p.lat, lng: p.lng,
      prefCode: p.place?.prefCode ?? null, cityCode: p.place?.cityCode ?? null,
      cityName: p.place?.cityName ?? null, prefName: p.place?.prefName ?? null,
      imageUrl: u.image, originalUrl: u.original, videoUrl: u.video, durationMs: p.video ? (p.durationMs ?? null) : null,
    };
  };
  // 判定に使う地図ファイルが読めなくても（電波が悪いなど）、写真は場所未設定として残す
  const safeLocate = (lat: number, lng: number) => locate(lat, lng).catch(() => null);
  const list = async (keep: (p: LocalPhoto) => boolean) =>
    (await (await db()).all())
      .filter(keep)
      .sort((a, b) => b.takenAt.localeCompare(a.takenAt))
      .map(toDTO);

  return {
    async stats() {
      const s: Stats = { prefs: {}, cities: {}, unlocated: 0 };
      for (const p of await (await db()).all()) {
        if (!p.place) { s.unlocated++; continue; }
        s.prefs[p.place.prefCode] = (s.prefs[p.place.prefCode] ?? 0) + 1;
        s.cities[p.place.cityCode] = (s.cities[p.place.cityCode] ?? 0) + 1;
      }
      return s;
    },
    listByPref: (prefCode) => list((p) => p.place?.prefCode === prefCode),
    listByCity: (cityCode) => list((p) => p.place?.cityCode === cityCode),
    listUnlocated: () => list((p) => !p.place),
    async add({ original, filtered, filter, takenAt, coords, video }) {
      const place = coords ? await safeLocate(coords.lat, coords.lng) : null;
      await (await db()).put({
        id: crypto.randomUUID(), userName: GUEST_NAME, filter, takenAt: takenAt.toISOString(),
        lat: coords?.lat ?? null, lng: coords?.lng ?? null, place, original, filtered, sample: false,
        ...(video ? { video: video.blob, durationMs: video.durationMs } : {}),
      });
      return { place };
    },
    async remove(id) {
      const d = await db();
      const p = await d.get(id);
      if (!p) return false;
      await d.delete(id);
      // 消したサンプルが、開き直したときに入れ直されないようにする
      if (p.sample) markSampleDeleted(id);
      urls.delete(id);
      return true;
    },
    async setLocation(id, lat, lng) {
      const d = await db();
      const p = await d.get(id);
      if (!p) return null;
      const place = await safeLocate(lat, lng);
      await d.put({ ...p, lat, lng, place });
      return { place };
    },
  };
}
