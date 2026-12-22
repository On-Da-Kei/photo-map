import type postgres from "postgres";
import type { Feature, Geometry } from "geojson";
import { normalizeN03, type N03Props } from "./n03-normalize";

type N03Feature = Feature<Geometry, N03Props>;

/**
 * N03 フィーチャー群を一時テーブルに入れ、コードごとに ST_Union して municipalities を作り直す。
 * 戻り値は作成した市区町村の数。
 */
export async function importFeatures(sql: postgres.Sql, features: Iterable<N03Feature> | AsyncIterable<N03Feature>) {
  return sql.begin(async (tx) => {
    await tx`CREATE TEMP TABLE n03_raw (code text, pref_code text, pref_name text, city_name text, geom geometry) ON COMMIT DROP`;
    let batch: Record<string, string>[] = [];
    const flush = async () => {
      if (!batch.length) return;
      await tx`
        INSERT INTO n03_raw (code, pref_code, pref_name, city_name, geom)
        SELECT code, pref_code, pref_name, city_name, ST_SetSRID(ST_GeomFromGeoJSON(geojson), 4326)
        FROM json_to_recordset(${tx.json(batch)}::json)
          AS x(code text, pref_code text, pref_name text, city_name text, geojson text)`;
      batch = [];
    };
    for await (const f of features) {
      const m = f.geometry && normalizeN03(f.properties ?? {});
      if (!m) continue;
      batch.push({ code: m.code, pref_code: m.prefCode, pref_name: m.prefName, city_name: m.cityName, geojson: JSON.stringify(f.geometry) });
      if (batch.length >= 500) await flush();
    }
    await flush();

    await tx`TRUNCATE municipalities CASCADE`;
    const res = await tx`
      INSERT INTO municipalities (code, pref_code, pref_name, city_name, geom)
      SELECT code, min(pref_code), min(pref_name), min(city_name),
             ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_Union(ST_MakeValid(geom))), 3))
      FROM n03_raw GROUP BY code`;
    return res.count;
  });
}
