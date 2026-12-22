import { applyHeisei, type FilterParams } from "@/lib/filter/heisei";
import { drawDateStamp } from "@/lib/filter/stamp";

export const MAX_EDGE = 1600;
export const JPEG_QUALITY = 0.85;

export function fitSize(w: number, h: number, maxEdge = MAX_EDGE): { width: number; height: number } {
  const s = Math.min(1, maxEdge / Math.max(w, h));
  return { width: Math.round(w * s), height: Math.round(h * s) };
}

export function buildUploadForm(input: {
  original: Blob; filtered: Blob; filter: string; takenAt: Date; coords: { lat: number; lng: number } | null;
}): FormData {
  const f = new FormData();
  f.set("original", input.original, "original.jpg");
  f.set("filtered", input.filtered, "filtered.jpg");
  f.set("filter", input.filter);
  f.set("takenAt", input.takenAt.toISOString());
  if (input.coords) {
    f.set("lat", String(input.coords.lat));
    f.set("lng", String(input.coords.lng));
  }
  return f;
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** 元画像（長辺1600まで）をそのまま描いたキャンバス */
export function renderOriginal(src: CanvasImageSource, sw: number, sh: number) {
  const { width, height } = fitSize(sw, sh);
  const c = canvas(width, height);
  c.getContext("2d")!.drawImage(src, 0, 0, width, height);
  return c;
}

/**
 * 平成フィルター版。params.scale の解像度で処理してから拡大し（甘い解像感）、
 * 最後に日付を写し込む。
 */
export function renderFiltered(src: CanvasImageSource, sw: number, sh: number, params: FilterParams, date: Date, maxEdge = MAX_EDGE, seed?: number) {
  const out = fitSize(sw, sh, maxEdge);
  const lw = Math.max(1, Math.round(out.width * params.scale));
  const lh = Math.max(1, Math.round(out.height * params.scale));
  const low = canvas(lw, lh);
  const lctx = low.getContext("2d", { willReadFrequently: true })!;
  lctx.drawImage(src, 0, 0, lw, lh);
  const img = lctx.getImageData(0, 0, lw, lh);
  applyHeisei(img.data, lw, lh, params, seed);
  lctx.putImageData(img, 0, 0);

  const c = canvas(out.width, out.height);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "low";
  ctx.drawImage(low, 0, 0, out.width, out.height);
  drawDateStamp(ctx, date, out.width, out.height);
  return c;
}

export function toJpeg(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("画像の変換に失敗しました"))), "image/jpeg", JPEG_QUALITY),
  );
}
