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
