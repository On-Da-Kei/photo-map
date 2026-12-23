import { expect, test } from "vitest";
import type { Feature, FeatureCollection, Polygon } from "geojson";
import { findFeature, locateFrom } from "@/lib/geo/locateClient";

// d3-geo の向き（経度を横、緯度を縦に見て時計回り）で四角を作る
const box = <P>(x0: number, y0: number, x1: number, y1: number, properties: P): Feature<Polygon, P> => ({
  type: "Feature",
  properties,
  geometry: { type: "Polygon", coordinates: [[[x0, y0], [x0, y1], [x1, y1], [x1, y0], [x0, y0]]] },
});
const fc = <P>(...features: Feature<Polygon, P>[]): FeatureCollection<Polygon, P> => ({ type: "FeatureCollection", features });

const prefs = fc(
  box(139.0, 35.0, 139.5, 35.5, { prefCode: "91", prefName: "西県" }),
  box(139.5, 35.0, 140.0, 35.5, { prefCode: "92", prefName: "東県" }),
);
const cities: Record<string, FeatureCollection<Polygon, { code: string; cityName: string }>> = {
  "91": fc(box(139.0, 35.0, 139.25, 35.5, { code: "91001", cityName: "西市" }), box(139.25, 35.0, 139.5, 35.5, { code: "91002", cityName: "中市" })),
  "92": fc(box(139.5, 35.0, 140.0, 35.5, { code: "92001", cityName: "東市" })),
};
const loadCities = async (code: string) => cities[code];

test("内側の点はその地物を返す", () => {
  expect(findFeature(139.1, 35.2, cities["91"], 2)?.properties.code).toBe("91001");
});

test("境界の少し外は最寄りに寄せる（0.5km外 → 2km以内なので東市）", () => {
  // 東端 140.0 から経度 0.0055 度 ≒ 0.5km（北緯35.25度）
  expect(findFeature(140.0055, 35.25, cities["92"], 2)?.properties.code).toBe("92001");
});

test("2kmより遠い外側は null", () => {
  expect(findFeature(140.055, 35.25, cities["92"], 2)).toBeNull();
});

test("県の簡略化境界の外1km（海岸のすぐ外）でも市区町村まで決まる", async () => {
  expect(await locateFrom(35.25, 140.01, prefs, loadCities)).toEqual({
    prefCode: "92", prefName: "東県", cityCode: "92001", cityName: "東市",
  });
});

test("県の内側なら、その県の市区町村を返す", async () => {
  expect(await locateFrom(35.3, 139.3, prefs, loadCities)).toEqual({
    prefCode: "91", prefName: "西県", cityCode: "91002", cityName: "中市",
  });
});

test("海の真ん中（どこからも遠い）は null", async () => {
  expect(await locateFrom(35.25, 141.0, prefs, loadCities)).toBeNull();
});
