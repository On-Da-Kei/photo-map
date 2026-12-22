import { beforeEach, expect, test } from "vitest";
import { sql } from "@/db/client";
import { insertSquare, resetDb } from "../setup-db";

beforeEach(resetDb);

test("municipalities に MultiPolygon を挿入し、ST_Contains で取得できる", async () => {
  await insertSquare();
  const rows = await sql`
    SELECT code FROM municipalities
    WHERE ST_Contains(geom, ST_SetSRID(ST_Point(139.05, 35.05), 4326))`;
  expect(rows.map((r) => r.code)).toEqual(["99001"]);
});
