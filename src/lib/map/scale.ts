export const UNVISITED = "#fbfaf6";
// 日付写し込みのオレンジを薄→濃に5段階
export const RAMP = ["#ffe3c2", "#ffc285", "#ff9f45", "#f07a1f", "#d9480f"] as const;

/** 枚数を色にする。差が大きくなりがちなので対数で段階分けする */
export function fillFor(count: number, max: number): string {
  if (count <= 0 || max <= 0) return UNVISITED;
  if (max <= 1) return RAMP[RAMP.length - 1];
  const t = Math.log(Math.min(count, max)) / Math.log(max);
  return RAMP[Math.min(RAMP.length - 1, Math.floor(t * RAMP.length))];
}
