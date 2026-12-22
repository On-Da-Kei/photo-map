import { sql } from "@/db/client";

export async function resetDb() {
  await sql`TRUNCATE photos, users, municipalities CASCADE`;
}

// 139.0〜139.1, 35.0〜35.1 の正方形
export async function insertSquare(code = "99001") {
  await sql`
    INSERT INTO municipalities (code, pref_code, pref_name, city_name, geom)
    VALUES (${code}, '99', 'テスト県', 'テスト市',
      ST_Multi(ST_GeomFromText('POLYGON((139.0 35.0, 139.1 35.0, 139.1 35.1, 139.0 35.1, 139.0 35.0))', 4326)))`;
}
