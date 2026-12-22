import { DESIGNATED_CITIES, designatedParent } from "./designated-cities";

export type N03Props = Record<string, string | null | undefined>;
export type Municipality = { code: string; prefCode: string; prefName: string; cityName: string };

/**
 * N03 の1フィーチャーを「市区町村」単位に正規化する。
 * 政令市の区は親の市にまとめる。東京23区はそのまま区として扱う。
 * 所属未定地（コードなし）は null。
 */
export function normalizeN03(props: N03Props): Municipality | null {
  const raw = (props.N03_007 ?? "").trim();
  if (!/^\d{5}$/.test(raw)) return null;

  const prefName = (props.N03_001 ?? "").trim();
  const prefCode = raw.slice(0, 2);
  const parent = designatedParent(raw);
  if (parent) return { code: parent, prefCode, prefName, cityName: DESIGNATED_CITIES[parent] };
  if (DESIGNATED_CITIES[raw]) return { code: raw, prefCode, prefName, cityName: DESIGNATED_CITIES[raw] };

  const cityName = (props.N03_004 ?? "").trim() || (props.N03_003 ?? "").trim();
  return { code: raw, prefCode, prefName, cityName };
}
