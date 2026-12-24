import type { ModeId } from "@/lib/filter/heisei";

/** 録画は1本30秒まで（保存先の容量とアップロードの上限に合わせる） */
export const MAX_RECORD_MS = 30_000;

// iPhone の Safari は mp4 で録る。ほかのブラウザは webm のことがある
const TYPES = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];

export function pickRecorderType(isSupported: (type: string) => boolean): string | null {
  return TYPES.find((t) => isSupported(t)) ?? null;
}

/** 「きれい」はなめらかに、平成フィルターは昔のケータイ動画らしく軽く */
export function recorderBitrate(mode: ModeId): number {
  return mode === "clear" ? 8_000_000 : 2_500_000;
}

export function formatDuration(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
