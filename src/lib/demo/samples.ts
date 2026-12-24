import type { PresetId } from "@/lib/filter/heisei";
import type { Place } from "@/lib/geo/locate";

export type Sample = { id: string; file: string; filter: PresetId; takenAt: string; lat: number; lng: number; place: Place };

const SHIBUYA: Place = { prefCode: "13", prefName: "東京都", cityCode: "13113", cityName: "渋谷区" };
const OSAKA: Place = { prefCode: "27", prefName: "大阪府", cityCode: "27100", cityName: "大阪市" };
const SAPPORO: Place = { prefCode: "01", prefName: "北海道", cityCode: "01100", cityName: "札幌市" };

/**
 * デモ版のサンプル写真（public/demo、出典は public/demo/CREDITS.md）。
 * 市区町村は家族用の DB（PostGIS）で事前に判定した値。
 * 居酒屋と時計は実際の撮影年（2007年＝平成19年）に合わせている。
 */
export const SAMPLES: Sample[] = [
  { id: "sample-shibuya-dusk", file: "shibuya-dusk.jpg", filter: "utsurun", takenAt: "2026-08-14T18:40:00+09:00", lat: 35.657352, lng: 139.702915, place: SHIBUYA },
  { id: "sample-shibuya-night", file: "shibuya-night.jpg", filter: "night", takenAt: "2026-05-03T21:30:00+09:00", lat: 35.660128, lng: 139.700625, place: SHIBUYA },
  { id: "sample-osaka-izakaya", file: "osaka-izakaya.jpg", filter: "night", takenAt: "2007-08-20T21:10:00+09:00", lat: 34.6687, lng: 135.5013, place: OSAKA },
  { id: "sample-osaka-clock", file: "osaka-clock.jpg", filter: "compact", takenAt: "2007-08-21T10:30:00+09:00", lat: 34.7025, lng: 135.4959, place: OSAKA },
  { id: "sample-sapporo-odori", file: "sapporo-odori.jpg", filter: "compact", takenAt: "2026-02-08T11:00:00+09:00", lat: 43.061936, lng: 141.354292, place: SAPPORO },
  { id: "sample-sapporo-underground", file: "sapporo-underground.jpg", filter: "utsurun", takenAt: "2026-02-09T16:45:00+09:00", lat: 43.064, lng: 141.353, place: SAPPORO },
];
