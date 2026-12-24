import { sql } from "@/db/client";
import type { Place } from "@/lib/geo/locate";

export type PhotoDTO = {
  id: string;
  userName: string;
  filter: string;
  takenAt: string;
  lat: number | null;
  lng: number | null;
  prefCode: string | null;
  cityCode: string | null;
  cityName: string | null;
  prefName: string | null;
  imageUrl: string;
  originalUrl: string;
  /** 動画のときだけ。写真は null */
  videoUrl: string | null;
  durationMs: number | null;
};

type Row = Omit<PhotoDTO, "imageUrl" | "originalUrl" | "videoUrl" | "takenAt"> & { takenAt: Date; hasVideo: boolean };

const toDTO = ({ hasVideo, ...r }: Row): PhotoDTO => ({
  ...r,
  takenAt: r.takenAt.toISOString(),
  imageUrl: `/api/photos/${r.id}/image`,
  originalUrl: `/api/photos/${r.id}/image?v=original`,
  videoUrl: hasVideo ? `/api/photos/${r.id}/video` : null,
});

// 読みこみ時に DB へつながないよう、使うときに作る
const select = () => sql`
  SELECT p.id, u.name AS "userName", p.filter, p.taken_at AS "takenAt", p.lat, p.lng,
         p.pref_code AS "prefCode", p.city_code AS "cityCode", m.city_name AS "cityName", m.pref_name AS "prefName",
         (p.video_key IS NOT NULL) AS "hasVideo", p.duration_ms AS "durationMs"
  FROM photos p JOIN users u ON u.id = p.user_id LEFT JOIN municipalities m ON m.code = p.city_code`;

export async function insertPhoto(p: {
  id: string; userId: string; originalKey: string; filteredKey: string; filter: string;
  takenAt: Date; lat: number | null; lng: number | null; place: Place | null;
  videoKey?: string | null; durationMs?: number | null;
}) {
  await sql`
    INSERT INTO photos (id, user_id, original_key, filtered_key, filter, taken_at, lat, lng, pref_code, city_code, video_key, duration_ms)
    VALUES (${p.id}, ${p.userId}, ${p.originalKey}, ${p.filteredKey}, ${p.filter}, ${p.takenAt},
            ${p.lat}, ${p.lng}, ${p.place?.prefCode ?? null}, ${p.place?.cityCode ?? null}, ${p.videoKey ?? null}, ${p.durationMs ?? null})`;
}

export async function listByCity(cityCode: string) {
  return (await sql<Row[]>`${select()} WHERE p.city_code = ${cityCode} ORDER BY p.taken_at DESC`).map(toDTO);
}

export async function listByPref(prefCode: string) {
  return (await sql<Row[]>`${select()} WHERE p.pref_code = ${prefCode} ORDER BY p.taken_at DESC`).map(toDTO);
}

export async function listUnlocated() {
  return (await sql<Row[]>`${select()} WHERE p.city_code IS NULL ORDER BY p.taken_at DESC`).map(toDTO);
}

export async function getPhotoKeys(id: string) {
  const [row] = await sql<{ originalKey: string; filteredKey: string }[]>`
    SELECT original_key AS "originalKey", filtered_key AS "filteredKey" FROM photos WHERE id = ${id}`;
  return row ?? null;
}

/** 写真の記録を消し、消すべきファイルのキーを返す。見つからなければ null */
export async function deletePhoto(id: string): Promise<string[] | null> {
  const [row] = await sql<{ originalKey: string; filteredKey: string; videoKey: string | null }[]>`
    DELETE FROM photos WHERE id = ${id}
    RETURNING original_key AS "originalKey", filtered_key AS "filteredKey", video_key AS "videoKey"`;
  return row ? [row.originalKey, row.filteredKey, ...(row.videoKey ? [row.videoKey] : [])] : null;
}

export async function getVideoKey(id: string): Promise<string | null> {
  const [row] = await sql<{ videoKey: string | null }[]>`SELECT video_key AS "videoKey" FROM photos WHERE id = ${id}`;
  return row?.videoKey ?? null;
}

/** 見つからなければ false */
export async function updateLocation(id: string, lat: number, lng: number, place: Place | null) {
  const res = await sql`
    UPDATE photos SET lat = ${lat}, lng = ${lng}, pref_code = ${place?.prefCode ?? null}, city_code = ${place?.cityCode ?? null}
    WHERE id = ${id}`;
  return res.count > 0;
}

export async function countStats() {
  const rows = await sql<{ prefCode: string | null; cityCode: string | null; n: number }[]>`
    SELECT pref_code AS "prefCode", city_code AS "cityCode", count(*)::int AS n FROM photos GROUP BY 1, 2`;
  const prefs: Record<string, number> = {};
  const cities: Record<string, number> = {};
  let unlocated = 0;
  for (const r of rows) {
    if (!r.cityCode || !r.prefCode) { unlocated += r.n; continue; }
    prefs[r.prefCode] = (prefs[r.prefCode] ?? 0) + r.n;
    cities[r.cityCode] = r.n;
  }
  return { prefs, cities, unlocated };
}

export async function getMunicipality(code: string) {
  const [row] = await sql<{ cityName: string; prefName: string; prefCode: string }[]>`
    SELECT city_name AS "cityName", pref_name AS "prefName", pref_code AS "prefCode" FROM municipalities WHERE code = ${code}`;
  return row ?? null;
}
