import { expect, test } from "vitest";
import { geoIdentity, geoPath } from "d3-geo";
import type { Feature, MultiPolygon, FeatureCollection } from "geojson";
import { focusBounds, withoutRemoteIslands } from "@/lib/map/bounds";

const sq = (x: number, y: number, s: number) => [[[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]];
const multi = (...polys: number[][][][]): Feature<MultiPolygon> => ({ type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: polys } });
const path = geoPath(geoIdentity());

test("本体から遠い小さな島は拡大の範囲に入れない", () => {
  const f = multi(sq(0, 0, 10), sq(200, 200, 1));
  expect(focusBounds(f, path)).toEqual([[0, 0], [10, 10]]);
});

test("本体の近くの島は入れる", () => {
  const f = multi(sq(0, 0, 10), sq(15, 0, 2));
  expect(focusBounds(f, path)).toEqual([[0, 0], [17, 10]]);
});

test("本体の対角線より離れた島は入れない（東京都の伊豆諸島で23区が小さくなるのを防ぐ）", () => {
  // 本体の対角線は約14.1、島の中心までの距離は20
  const f = multi(sq(0, 0, 10), sq(24, 4, 2));
  expect(focusBounds(f, path)).toEqual([[0, 0], [10, 10]]);
});

test("写真のある場所が遠くても、それは範囲に含める", () => {
  const f = multi(sq(0, 0, 10), sq(200, 200, 1));
  expect(focusBounds(f, path, [[[200, 200], [201, 201]]])).toEqual([[0, 0], [201, 201]]);
});

test("全国表示の範囲合わせでは南鳥島・沖ノ鳥島などを除く", () => {
  const fc: FeatureCollection<MultiPolygon> = { type: "FeatureCollection", features: [
    multi(sq(139, 35, 1), sq(153.9, 24.2, 0.05), sq(136.0, 20.4, 0.02)),
    multi(sq(127.6, 26.1, 0.4), sq(122.9, 24.4, 0.1)),
  ] };
  const out = withoutRemoteIslands(fc);
  expect(out.features[0].geometry.coordinates.length).toBe(1);
  expect(out.features[1].geometry.coordinates.length).toBe(2);
});
