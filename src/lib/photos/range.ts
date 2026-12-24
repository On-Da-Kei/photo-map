/** HTTP の Range ヘッダー（bytes=…）を読む。iPhone の Safari は動画を Range で少しずつ取り寄せないと再生しない */
export type RangeResult = { kind: "full" } | { kind: "partial"; start: number; end: number } | { kind: "invalid" };

export function parseRange(header: string | null, size: number): RangeResult {
  if (!header) return { kind: "full" };
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === "" && m[2] === "")) return { kind: "invalid" };
  let start: number, end: number;
  if (m[1] === "") {
    // 最後の n バイト
    const n = Number(m[2]);
    if (n === 0) return { kind: "invalid" };
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return { kind: "invalid" };
  return { kind: "partial", start, end };
}
