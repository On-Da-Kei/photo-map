import { sql } from "@/db/client";

export type Place = { prefCode: string; prefName: string; cityCode: string; cityName: string };

const NEAREST_LIMIT_METERS = 2000;

/** 緯度経度から市区町村を判定する。境界の外でも 2km 以内なら最寄りに寄せる。 */
export async function locate(lat: number, lng: number): Promise<Place | null> {
  const rows = await sql<Place[]>`
    WITH p AS (SELECT ST_SetSRID(ST_Point(${lng}, ${lat}), 4326) AS pt)
    (SELECT pref_code AS "prefCode", pref_name AS "prefName", code AS "cityCode", city_name AS "cityName", 0 AS d
       FROM municipalities, p WHERE ST_Contains(geom, p.pt) LIMIT 1)
    UNION ALL
    (SELECT pref_code, pref_name, code, city_name, ST_Distance(geom::geography, p.pt::geography)
       FROM municipalities, p
      WHERE ST_DWithin(geom::geography, p.pt::geography, ${NEAREST_LIMIT_METERS})
      ORDER BY 5 LIMIT 1)
    ORDER BY d LIMIT 1`;
  if (!rows.length) return null;
  const { prefCode, prefName, cityCode, cityName } = rows[0];
  return { prefCode, prefName, cityCode, cityName };
}
