import type { GeoPath, GeoPermissibleObjects } from "d3-geo";
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon, Position } from "geojson";

export type Bounds = [[number, number], [number, number]];

const polygonsOf = (g: Geometry): Position[][][] =>
  g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];

const union = (bs: Bounds[]): Bounds => [
  [Math.min(...bs.map((b) => b[0][0])), Math.min(...bs.map((b) => b[0][1]))],
  [Math.max(...bs.map((b) => b[1][0])), Math.max(...bs.map((b) => b[1][1]))],
];

/**
 * 県を拡大するときの範囲。一番大きい陸地と、その近く（対角線の2倍以内）の島だけを入れる。
 * 東京都の小笠原・沖ノ鳥島・南鳥島のせいで23区が豆粒になるのを防ぐ。
 * extra（写真のある市区町村の範囲など）は遠くても必ず含める。
 */
export function focusBounds(feature: Feature<Geometry>, path: GeoPath<unknown, GeoPermissibleObjects>, extra: Bounds[] = []): Bounds {
  const parts = polygonsOf(feature.geometry).map((coordinates) => {
    const poly: Polygon = { type: "Polygon", coordinates };
    return { bounds: path.bounds(poly) as Bounds, area: Math.abs(path.area(poly)), c: path.centroid(poly) };
  });
  if (!parts.length) return union(extra.length ? extra : [path.bounds(feature) as Bounds]);
  const main = parts.reduce((a, b) => (b.area > a.area ? b : a));
  const [[x0, y0], [x1, y1]] = main.bounds;
  const reach = 2 * Math.hypot(x1 - x0, y1 - y0);
  const near = parts.filter((p) => Math.hypot(p.c[0] - main.c[0], p.c[1] - main.c[1]) <= reach).map((p) => p.bounds);
  return union([...near, ...extra]);
}

const ringCenter = (ring: Position[]) => [
  ring.reduce((s, p) => s + p[0], 0) / ring.length,
  ring.reduce((s, p) => s + p[1], 0) / ring.length,
];
/** 小笠原より東・南の離島（南鳥島・沖ノ鳥島・小笠原諸島） */
const isRemote = ([lng, lat]: number[]) => (lng > 141.5 && lat < 30) || lat < 23;

/** 全国表示の範囲合わせ用。遠い離島のポリゴンを取り除いたコピーを返す（描画には元データを使う） */
export function withoutRemoteIslands<P>(fc: FeatureCollection<Geometry, P>): FeatureCollection<MultiPolygon, P> {
  return {
    type: "FeatureCollection",
    features: fc.features
      .map((f) => ({
        ...f,
        geometry: { type: "MultiPolygon" as const, coordinates: polygonsOf(f.geometry).filter((poly) => !isRemote(ringCenter(poly[0]))) },
      }))
      .filter((f) => f.geometry.coordinates.length > 0),
  };
}
