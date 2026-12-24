"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isFilteredMode, PRESETS, type ModeId } from "@/lib/filter/heisei";
import { drawDateStamp } from "@/lib/filter/stamp";
import { fitSize, renderFiltered, renderOriginal, renderStamped, toJpeg } from "./capture";
import { MAX_RECORD_MS, pickRecorderType, recorderBitrate } from "./recorder";

// 「きれい」の動画の大きさ（長辺）とコマ数。平成フィルターはプレビューの画面（約15コマ）をそのまま録る
const CLEAR_EDGE = 1920;
const CLEAR_FPS = 30;
const FILTERED_FPS = 15;

export type Recorded = {
  video: Blob;
  durationMs: number;
  takenAt: Date;
  mode: ModeId;
  /** 表紙の画像（録り始めの1コマ） */
  original: Blob;
  filtered: Blob;
};

type Opts = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  previewRef: React.RefObject<HTMLCanvasElement | null>;
  onDone: (r: Recorded) => void;
  onError: (message: string) => void;
};

/** 録画。平成フィルターはプレビューのキャンバスを、「きれい」はカメラ映像に日付を重ねたキャンバスを録る */
export function useVideoRecorder({ videoRef, previewRef, onDone, onError }: Opts) {
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const stopRef = useRef<(() => void) | null>(null);

  const stop = useCallback(() => stopRef.current?.(), []);
  // 画面を離れたら録画も止める
  useEffect(() => () => stopRef.current?.(), []);

  const start = useCallback(async (mode: ModeId) => {
    const v = videoRef.current;
    if (!v || !v.videoWidth || stopRef.current) return;
    const type = typeof MediaRecorder === "undefined" ? null : pickRecorderType((t) => MediaRecorder.isTypeSupported(t));
    if (!type) return onError("このブラウザでは動画を撮れません。");

    const takenAt = new Date();
    const w = v.videoWidth, h = v.videoHeight;
    // 表紙は録り始めの1コマから、写真と同じ作り方で作る
    const coverJobs = Promise.all([
      toJpeg(renderOriginal(v, w, h)),
      toJpeg(isFilteredMode(mode) ? renderFiltered(v, w, h, PRESETS[mode].params, takenAt) : renderStamped(v, w, h, takenAt)),
    ]);

    // 録る映像
    let drawRaf = 0;
    let canvasStream: MediaStream;
    if (isFilteredMode(mode)) {
      const preview = previewRef.current;
      if (!preview) return onError("プレビューが準備できていません。");
      canvasStream = preview.captureStream(FILTERED_FPS);
    } else {
      const size = fitSize(w, h, CLEAR_EDGE);
      const c = document.createElement("canvas");
      c.width = size.width;
      c.height = size.height;
      const ctx = c.getContext("2d");
      if (!ctx) return onError("動画を準備できませんでした（メモリ不足の可能性）。");
      const draw = () => {
        drawRaf = requestAnimationFrame(draw);
        ctx.drawImage(v, 0, 0, c.width, c.height);
        drawDateStamp(ctx, takenAt, c.width, c.height);
      };
      draw();
      canvasStream = c.captureStream(CLEAR_FPS);
    }

    // 音。マイクを断られても、音なしで録る
    let mic: MediaStream | null = null;
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      mic = null;
    }
    const stream = new MediaStream([...canvasStream.getVideoTracks(), ...(mic?.getAudioTracks() ?? [])]);

    let rec: MediaRecorder;
    try {
      rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: recorderBitrate(mode) });
    } catch {
      cancelAnimationFrame(drawRaf);
      mic?.getTracks().forEach((t) => t.stop());
      return onError("このブラウザでは動画を撮れません。");
    }
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const startedAt = performance.now();
    const tick = setInterval(() => setElapsedMs(performance.now() - startedAt), 250);
    const limit = setTimeout(() => stopRef.current?.(), MAX_RECORD_MS);

    rec.onstop = async () => {
      const durationMs = Math.min(MAX_RECORD_MS, performance.now() - startedAt);
      clearInterval(tick);
      clearTimeout(limit);
      cancelAnimationFrame(drawRaf);
      stream.getTracks().forEach((t) => t.stop());
      mic?.getTracks().forEach((t) => t.stop());
      stopRef.current = null;
      setRecording(false);
      try {
        const [original, filtered] = await coverJobs;
        onDone({ video: new Blob(chunks, { type: rec.mimeType || type }), durationMs, takenAt, mode, original, filtered });
      } catch (e) {
        onError((e as Error).message);
      }
    };

    stopRef.current = () => {
      if (rec.state !== "inactive") rec.stop();
    };
    setElapsedMs(0);
    setRecording(true);
    // 1秒ごとに区切って受け取る（途中で止まっても、そこまでは残る）
    rec.start(1000);
  }, [videoRef, previewRef, onDone, onError]);

  return { recording, elapsedMs, start, stop };
}
