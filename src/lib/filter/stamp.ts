const pad = (n: number) => String(n).padStart(2, "0");

/** 端末のローカル時刻で 'YY MM DD */
export function formatDateStamp(date: Date): string {
  return `'${pad(date.getFullYear() % 100)} ${pad(date.getMonth() + 1)} ${pad(date.getDate())}`;
}

// 7セグメント: a b c d e f g
const SEGMENTS: Record<string, string> = {
  "0": "abcdef", "1": "bc", "2": "abged", "3": "abgcd", "4": "fgbc",
  "5": "afgcd", "6": "afgedc", "7": "abc", "8": "abcdefg", "9": "abcdfg",
};

function drawDigit(ctx: CanvasRenderingContext2D, ch: string, x: number, y: number, w: number, h: number, t: number) {
  const segs = SEGMENTS[ch] ?? "";
  const half = h / 2;
  const rects: Record<string, [number, number, number, number]> = {
    a: [x + t, y, w - 2 * t, t],
    b: [x + w - t, y + t, t, half - 1.5 * t],
    c: [x + w - t, y + half + t / 2, t, half - 1.5 * t],
    d: [x + t, y + h - t, w - 2 * t, t],
    e: [x, y + half + t / 2, t, half - 1.5 * t],
    f: [x, y + t, t, half - 1.5 * t],
    g: [x + t, y + half - t / 2, w - 2 * t, t],
  };
  for (const s of segs) ctx.fillRect(...rects[s]);
}

/** 右下にオレンジの 7セグ日付を写し込む（薄いにじみ付き） */
export function drawDateStamp(ctx: CanvasRenderingContext2D, date: Date, width: number, height: number) {
  const text = formatDateStamp(date);
  const h = Math.round(Math.min(width, height) * 0.055);
  const w = h * 0.55, t = Math.max(1, h * 0.12), gap = h * 0.22, space = w * 0.7;
  const total = [...text].reduce((acc, ch) => acc + (ch === " " ? space : ch === "'" ? t * 2 : w) + gap, -gap);
  let x = width - total - width * 0.05;
  const y = height - h - height * 0.06;

  ctx.save();
  ctx.fillStyle = "#ff8a1f";
  ctx.shadowColor = "rgba(255, 110, 20, 0.85)";
  ctx.shadowBlur = h * 0.35;
  ctx.globalAlpha = 0.92;
  for (const ch of text) {
    if (ch === "'") { ctx.fillRect(x, y, t, h * 0.3); x += t * 2 + gap; continue; }
    if (ch === " ") { x += space + gap; continue; }
    drawDigit(ctx, ch, x, y, w, h, t);
    x += w + gap;
  }
  ctx.restore();
}
