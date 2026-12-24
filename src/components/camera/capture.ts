import { applyHeisei, type FilterParams } from "@/lib/filter/heisei";
import { drawDateStamp } from "@/lib/filter/stamp";

// 元の写真は iPhone の約1200万画素（4032×3024）まで。iOS Safari のキャンバス上限（約1677万画素）に収まる大きさ
export const ORIGINAL_MAX_EDGE = 4032;
// フィルター版は甘い解像感が持ち味なので、元より小さくてよい
export const FILTERED_MAX_EDGE = 2400;
export const JPEG_QUALITY = 0.92;
// 平成フィルターは、この長辺 × params.scale の粗さで色や粒子を計算する。
// プレビューと保存で同じ値を使うので、撮る前に見たままの写りで保存される
export const FILTER_BASE_EDGE = 960;

/** フィルターを計算する粗い画像の大きさ（プレビューと保存で共通） */
export function filterLowSize(sw: number, sh: number, params: FilterParams) {
  return fitSize(sw, sh, Math.round(FILTER_BASE_EDGE * params.scale));
}

export function fitSize(w: number, h: number, maxEdge: number): { width: number; height: number } {
  const s = Math.min(1, maxEdge / Math.max(w, h));
  return { width: Math.round(w * s), height: Math.round(h * s) };
}

export function buildUploadForm(input: {
  original: Blob; filtered: Blob; filter: string; takenAt: Date; coords: { lat: number; lng: number } | null;
  video?: { blob: Blob; durationMs: number };
}): FormData {
  const f = new FormData();
  f.set("original", input.original, "original.jpg");
  f.set("filtered", input.filtered, "filtered.jpg");
  f.set("filter", input.filter);
  f.set("takenAt", input.takenAt.toISOString());
  if (input.video) {
    f.set("video", input.video.blob, "video");
    f.set("durationMs", String(Math.round(input.video.durationMs)));
  }
  if (input.coords) {
    f.set("lat", String(input.coords.lat));
    f.set("lng", String(input.coords.lng));
  }
  return f;
}

function canvas(w: number, h: number, reuse?: HTMLCanvasElement) {
  const c = reuse ?? document.createElement("canvas");
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
  return c;
}

function ctx2d(c: HTMLCanvasElement, opts?: CanvasRenderingContext2DSettings) {
  const ctx = c.getContext("2d", opts);
  if (!ctx) throw new Error("画像を処理できませんでした（メモリ不足の可能性）。アプリを開き直してください。");
  return ctx;
}

/** 元画像（長辺 ORIGINAL_MAX_EDGE まで）をそのまま描いたキャンバス */
export function renderOriginal(src: CanvasImageSource, sw: number, sh: number) {
  const { width, height } = fitSize(sw, sh, ORIGINAL_MAX_EDGE);
  const c = canvas(width, height);
  ctx2d(c).drawImage(src, 0, 0, width, height);
  return c;
}

/**
 * 平成フィルター版。filterLowSize の粗さで処理してから maxEdge まで拡大し（甘い解像感）、
 * 最後に日付を写し込む。
 * プレビューでは reuse に同じキャンバスを渡し、毎フレームの確保を避ける（iOS のキャンバスメモリ上限対策）。
 */
export function renderFiltered(
  src: CanvasImageSource, sw: number, sh: number, params: FilterParams, date: Date,
  maxEdge = FILTERED_MAX_EDGE, seed?: number, reuse?: { low: HTMLCanvasElement; out: HTMLCanvasElement },
) {
  const out = fitSize(sw, sh, maxEdge);
  const { width: lw, height: lh } = filterLowSize(sw, sh, params);
  const low = canvas(lw, lh, reuse?.low);
  const lctx = ctx2d(low, { willReadFrequently: true });
  lctx.drawImage(src, 0, 0, lw, lh);
  const img = lctx.getImageData(0, 0, lw, lh);
  applyHeisei(img.data, lw, lh, params, seed);
  lctx.putImageData(img, 0, 0);

  const c = canvas(out.width, out.height, reuse?.out);
  const ctx = ctx2d(c);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(low, 0, 0, out.width, out.height);
  drawDateStamp(ctx, date, out.width, out.height);
  return c;
}

export function toJpeg(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error("画像の変換に失敗しました"))), "image/jpeg", JPEG_QUALITY),
  );
}

/** 「きれい」の表示用の大きさ（元の写真と同じ） */
export function stampedSize(sw: number, sh: number) {
  return fitSize(sw, sh, ORIGINAL_MAX_EDGE);
}

/** 「きれい」の表示用：画質はそのままに、日付だけ写し込む */
export function renderStamped(src: CanvasImageSource, sw: number, sh: number, date: Date) {
  const { width, height } = stampedSize(sw, sh);
  const c = canvas(width, height);
  const ctx = ctx2d(c);
  ctx.drawImage(src, 0, 0, width, height);
  drawDateStamp(ctx, date, width, height);
  return c;
}
