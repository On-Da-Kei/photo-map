import { geoContains } from "d3-geo";
import type { Feature, FeatureCollection, Geometry, Position } from "geojson";
import type { Place } from "./locate";
import { loadTopo } from "@/components/map/useTopo";

type PrefProps = { prefCode: string; prefName: string };
type CityProps = { code: string; cityName: string };

/** 県の境界は全国用に強く簡略化しているので、外れても少し広めに探す */
export const PREF_SEARCH_KM = 10;
/** 市区町村は家族用（PostGIS）と同じく約2km以内の最寄りに寄せる */
export const CITY_NEAREST_KM = 2;
const KM_PER_DEG = 111.32;

const ringsOf = (g: Geometry): Position[][] =>
  g.type === "Polygon" ? g.coordinates : g.type === "MultiPolygon" ? g.coordinates.flat() : [];

/** 点から地物の境界までのおおよその距離（km）。狭い範囲なので緯度補正つきの平面近似で十分 */
function distanceKm(lng: number, lat: number, g: Geometry): number {
  const kx = KM_PER_DEG * Math.cos((lat * Math.PI) / 180);
  let best = Infinity;
  for (const ring of ringsOf(g)) {
    for (let i = 1; i < ring.length; i++) {
      const ax = (ring[i - 1][0] - lng) * kx, ay = (ring[i - 1][1] - lat) * KM_PER_DEG;
      const bx = (ring[i][0] - lng) * kx, by = (ring[i][1] - lat) * KM_PER_DEG;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    }
  }
  return best;
}

/** 点を含む地物。なければ境界まで maxKm 以内で一番近い地物。どちらもなければ null */
export function findFeature<P>(lng: number, lat: number, fc: FeatureCollection<Geometry, P>, maxKm: number): Feature<Geometry, P> | null {
  const inside = fc.features.find((f) => geoContains(f.geometry, [lng, lat]));
  if (inside) return inside;
  let best: Feature<Geometry, P> | null = null, bestD = maxKm;
  for (const f of fc.features) {
    const d = distanceKm(lng, lat, f.geometry);
    if (d <= bestD) { best = f; bestD = d; }
  }
  return best;
}

/** 県 → 市区町村の順に判定する（テストしやすいよう地図データは引数で受け取る） */
export async function locateFrom(
  lat: number, lng: number,
  prefs: FeatureCollection<Geometry, PrefProps>,
  loadCities: (prefCode: string) => Promise<FeatureCollection<Geometry, CityProps>>,
): Promise<Place | null> {
  const inside = prefs.features.find((f) => geoContains(f.geometry, [lng, lat]));
  const candidates = inside
    ? [inside]
    : prefs.features
        .map((f) => ({ f, d: distanceKm(lng, lat, f.geometry) }))
        .filter((c) => c.d <= PREF_SEARCH_KM)
        .sort((a, b) => a.d - b.d)
        .slice(0, 2)
        .map((c) => c.f);
  for (const pref of candidates) {
    const city = findFeature(lng, lat, await loadCities(pref.properties.prefCode), CITY_NEAREST_KM);
    if (city) {
      return { prefCode: pref.properties.prefCode, prefName: pref.properties.prefName, cityCode: city.properties.code, cityName: city.properties.cityName };
    }
  }
  return null;
}

/** ブラウザ用。公開済みの地図ファイル（/topo）で判定する */
export async function locateClient(lat: number, lng: number): Promise<Place | null> {
  const prefs = await loadTopo<PrefProps>("japan", "prefs");
  return locateFrom(lat, lng, prefs, (code) => loadTopo<CityProps>(code, "cities"));
}
