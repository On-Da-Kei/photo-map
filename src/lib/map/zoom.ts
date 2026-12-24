export type Transform = { k: number; x: number; y: number };
export const IDENTITY: Transform = { k: 1, x: 0, y: 0 };
const MAX_K = 40;

/** bounds（投影後の座標）を width×height に padding の余白付きで収める変換 */
export function zoomTo(bounds: [[number, number], [number, number]], width: number, height: number, padding = 0.9): Transform {
  const [[x0, y0], [x1, y1]] = bounds;
  const dx = Math.max(x1 - x0, 1e-6), dy = Math.max(y1 - y0, 1e-6);
  const k = Math.min(MAX_K, padding / Math.max(dx / width, dy / height));
  return { k, x: width / 2 - k * (x0 + x1) / 2, y: height / 2 - k * (y0 + y1) / 2 };
}

/** 指で拡大できる上限（県の拡大と掛け合わさる） */
export const USER_MAX_K = 8;

/**
 * 指での拡大・移動の範囲。t（県の拡大）の上に重ねる変換として、
 * 縮小は「日本全体が見えるところ（t を打ち消す 1/t.k）」まで、移動は日本全体の範囲までにする。
 * 全国表示（t が等倍）では縮小できず、画面の範囲内だけ動かせる。
 */
export function userZoomLimits(t: Transform, width: number, height: number) {
  const x0 = t.x, y0 = t.y, x1 = t.x + width * t.k, y1 = t.y + height * t.k;
  return {
    scaleExtent: [Math.min(1, 1 / t.k), USER_MAX_K] as [number, number],
    translateExtent: [[Math.min(0, x0), Math.min(0, y0)], [Math.max(width, x1), Math.max(height, y1)]] as [[number, number], [number, number]],
  };
}
