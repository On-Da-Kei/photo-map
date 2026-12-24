/** これ以上横に動いたらスライドとみなす（px） */
export const SWIPE_MIN_PX = 50;

/** 指の動き（dx: 右が正、dy: 下が正）から、次・前・なしを決める。縦に大きく動いたらスクロールのつもりとして無視 */
export function swipeDirection(dx: number, dy: number): "next" | "prev" | null {
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy)) return null;
  return dx < 0 ? "next" : "prev";
}

/** 並びの中で隣の写真の id。端では null（最後から最初へは回らない） */
export function neighbor(ids: string[], current: string, dir: "next" | "prev"): string | null {
  const i = ids.indexOf(current);
  if (i < 0) return null;
  return ids[dir === "next" ? i + 1 : i - 1] ?? null;
}
