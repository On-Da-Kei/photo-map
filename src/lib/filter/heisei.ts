export type FilterParams = {
  warmth: number;      // 暖色かぶり（R↑ B↓）
  greenShadow: number; // 暗部の緑かぶり（フィルムっぽさ）
  contrast: number;    // コントラスト（負で眠く）
  fade: number;        // 黒浮き・ハイライトの抑え
  grain: number;       // 粒子
  vignette: number;    // 周辺減光
  bloom: number;       // ハイライトのにじみ
  scale: number;       // 粗さ。FILTER_BASE_EDGE（capture.ts）に掛けた長辺で計算する
};

export type PresetId = "compact" | "utsurun" | "night";

export const PRESETS: Record<PresetId, { label: string; params: FilterParams }> = {
  compact: {
    label: "コンデジ",
    params: { warmth: 0.35, greenShadow: 0.15, contrast: 0.12, fade: 0.12, grain: 0.18, vignette: 0.25, bloom: 0.35, scale: 0.75 },
  },
  utsurun: {
    label: "写ルンです",
    params: { warmth: 0.55, greenShadow: 0.45, contrast: -0.05, fade: 0.28, grain: 0.42, vignette: 0.55, bloom: 0.5, scale: 0.6 },
  },
  night: {
    label: "夜フラッシュ",
    params: { warmth: 0.15, greenShadow: 0.1, contrast: 0.35, fade: 0.05, grain: 0.3, vignette: 0.7, bloom: 0.65, scale: 0.7 },
  },
};

/** 撮影モード：平成フィルター3種と、フィルターも日付も付けない「きれい」 */
export type ModeId = PresetId | "clear";
export const MODES: { id: ModeId; label: string }[] = [
  ...(Object.keys(PRESETS) as PresetId[]).map((id) => ({ id, label: PRESETS[id].label })),
  { id: "clear", label: "きれい" },
];

export function isFilteredMode(id: string): id is PresetId {
  return id in PRESETS;
}

/** 保存されている写真のモード名を表示用にする（古い値・知らない値はそのまま出す） */
export function modeLabel(id: string): string {
  return MODES.find((m) => m.id === id)?.label ?? id;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BLOOM_THRESHOLD = 200;
const BLOOM_DOWNSAMPLE = 4;

/** 明るい部分を 1/4 に縮めてぼかしたマスク（0..1）を作る */
function bloomMask(data: Uint8ClampedArray, w: number, h: number) {
  const s = BLOOM_DOWNSAMPLE;
  const mw = Math.ceil(w / s), mh = Math.ceil(h / s);
  const m = new Float32Array(mw * mh);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      if (l > BLOOM_THRESHOLD) m[((y / s) | 0) * mw + ((x / s) | 0)] += (l - BLOOM_THRESHOLD) / (255 - BLOOM_THRESHOLD) / (s * s);
    }
  }
  const r = Math.max(1, Math.round(Math.min(mw, mh) / 24));
  const blur = (src: Float32Array, horizontal: boolean) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        let sum = 0, n = 0;
        for (let k = -r; k <= r; k++) {
          const xx = horizontal ? x + k : x, yy = horizontal ? y : y + k;
          if (xx < 0 || yy < 0 || xx >= mw || yy >= mh) continue;
          sum += src[yy * mw + xx]; n++;
        }
        out[y * mw + x] = sum / n;
      }
    }
    return out;
  };
  return { mask: blur(blur(m, true), false), mw };
}

/**
 * 平成フィルターを ImageData の data にその場でかける。
 * 順番: トーン → 色かぶり → にじみ → 周辺減光 → 粒子
 */
export function applyHeisei(data: Uint8ClampedArray, width: number, height: number, p: FilterParams, seed?: number) {
  const rand = mulberry32(seed ?? (Math.random() * 2 ** 32) >>> 0);
  const bloom = p.bloom > 0 ? bloomMask(data, width, height) : null;
  const lift = p.fade * 0.25;
  const top = 1 - p.fade * 0.08;
  const k = 1 + p.contrast;
  const cx = (width - 1) / 2, cy = (height - 1) / 2;
  const maxD2 = cx * cx + cy * cy || 1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      let r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;

      // トーン
      r = lift + (0.5 + (r - 0.5) * k) * (top - lift);
      g = lift + (0.5 + (g - 0.5) * k) * (top - lift);
      b = lift + (0.5 + (b - 0.5) * k) * (top - lift);

      // 色かぶり
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      const shadow = (1 - Math.min(1, Math.max(0, l))) ** 2;
      r += p.warmth * 0.08;
      b -= p.warmth * 0.08;
      g += p.greenShadow * 0.07 * shadow;
      b += p.greenShadow * 0.02 * shadow;

      // にじみ
      if (bloom) {
        const v = bloom.mask[((y / BLOOM_DOWNSAMPLE) | 0) * bloom.mw + ((x / BLOOM_DOWNSAMPLE) | 0)] * p.bloom * 1.6;
        r += v; g += v * 0.92; b += v * 0.8;
      }

      // 周辺減光
      if (p.vignette > 0) {
        const d2 = ((x - cx) ** 2 + (y - cy) ** 2) / maxD2;
        const f = 1 - p.vignette * d2 * 0.85;
        r *= f; g *= f; b *= f;
      }

      // 粒子
      if (p.grain > 0) {
        const n = (rand() + rand() - 1) * p.grain * 0.14;
        r += n; g += n; b += n;
      }

      data[i] = r * 255;
      data[i + 1] = g * 255;
      data[i + 2] = b * 255;
    }
  }
}
