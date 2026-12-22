import { beforeEach, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { sql } from "@/db/client";
import { importFeatures } from "../../scripts/lib/import";
import { resetDb } from "../setup-db";

beforeEach(resetDb);

test("区を統合して municipalities に入れる", async () => {
  const fc = JSON.parse(readFileSync("tests/fixtures/n03-mini.geojson", "utf8"));
  const n = await importFeatures(sql, fc.features);
  expect(n).toBe(2);
  const rows = await sql`SELECT code, city_name, ST_GeometryType(geom) AS t FROM municipalities ORDER BY code`;
  expect(rows.map((r) => [r.code, r.city_name, r.t])).toEqual([
    ["13101", "千代田区", "ST_MultiPolygon"],
    ["14100", "横浜市", "ST_MultiPolygon"],
  ]);
});
