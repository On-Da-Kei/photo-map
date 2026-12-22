import { beforeEach, expect, test } from "vitest";
import { locate } from "@/lib/geo/locate";
import { insertSquare, resetDb } from "../setup-db";

beforeEach(async () => {
  await resetDb();
  await insertSquare("99001");
});

test("ポリゴン内の点はその市区町村", async () => {
  expect(await locate(35.05, 139.05)).toEqual({ prefCode: "99", prefName: "テスト県", cityCode: "99001", cityName: "テスト市" });
});

test("ポリゴンの外 1km は 2km 以内なので最寄りに寄せる", async () => {
  expect((await locate(35.05, 139.11))?.cityCode).toBe("99001");
});

test("ポリゴンの外 10km は null", async () => {
  expect(await locate(35.05, 139.21)).toBeNull();
});
