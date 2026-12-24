"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { isFilteredMode, MODES, PRESETS, type ModeId } from "@/lib/filter/heisei";
import { getPhotoStore } from "@/lib/photos/store";
import { renderFiltered, renderOriginal, renderStamped, toJpeg } from "./capture";
import { DateOverlay } from "./DateOverlay";
import { formatDuration, MAX_RECORD_MS } from "./recorder";
import { useVideoRecorder, type Recorded } from "./useVideoRecorder";
import { useGeolocation } from "./useGeolocation";
import { SaveToDeviceButton } from "@/components/photo/SaveToDeviceButton";

// フィルターの計算は保存と同じ粗さ（capture.ts の FILTER_BASE_EDGE）で行い、画面に合わせた大きさに広げて表示する
const PREVIEW_EDGE = 1280;
const PREVIEW_INTERVAL_MS = 66; // 約15fps。フィルターは JS で画素を回すので間引いて発熱と電池を抑える

// photo は保存した写真か動画（「写真に保存」に渡す）
type Result = { kind: "saved"; place: string | null; photo: Blob; takenAt: string; isVideo: boolean } | { kind: "error"; message: string };

export function CameraView() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [preset, setPreset] = useState<ModeId>("compact");
  const presetRef = useRef(preset);
  useEffect(() => {
    presetRef.current = preset;
  }, [preset]);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [kind, setKind] = useState<"photo" | "video">("photo");
  const { coords, status } = useGeolocation();
  const coordsRef = useRef(coords);
  useEffect(() => {
    coordsRef.current = coords;
  }, [coords]);

  const onRecorded = useCallback(async (r: Recorded) => {
    setBusy(true);
    try {
      const { place } = await getPhotoStore().add({
        original: r.original, filtered: r.filtered, filter: r.mode, takenAt: r.takenAt, coords: coordsRef.current,
        video: { blob: r.video, durationMs: r.durationMs },
      });
      setResult({ kind: "saved", place: place ? place.cityName : null, photo: r.video, takenAt: r.takenAt.toISOString(), isVideo: true });
    } catch (e) {
      setResult({ kind: "error", message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }, []);
  const onRecordError = useCallback((message: string) => setResult({ kind: "error", message }), []);
  const recorder = useVideoRecorder({ videoRef, previewRef, onDone: onRecorded, onError: onRecordError });

  // カメラ起動
  useEffect(() => {
    let stream: MediaStream | undefined;
    let cancelled = false;
    const media = navigator.mediaDevices
      ? navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 4032 }, height: { ideal: 3024 } }, audio: false })
      : Promise.reject(new Error("no-media"));
    media
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const v = videoRef.current!;
        v.srcObject = s;
        v.play().catch(() => {});
      })
      .catch((e: Error) =>
        setCameraError(e.message === "no-media"
          ? "このブラウザではカメラを起動できません（HTTPS で開く必要があります）。下の「写真を選ぶ」は使えます。"
          : "カメラを使えません。ブラウザの設定でこのサイトのカメラを許可するか、下の「写真を選ぶ」を使ってください。"));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // フィルター付きプレビュー
  useEffect(() => {
    let raf = 0;
    let frame = 0;
    let last = 0;
    const low = document.createElement("canvas");
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const v = videoRef.current, out = previewRef.current;
      if (!v || !out || v.readyState < 2 || !v.videoWidth || now - last < PREVIEW_INTERVAL_MS) return;
      last = now;
      // 「きれい」はカメラの映像をそのまま見せるので、フィルターの計算をしない
      const mode = presetRef.current;
      if (!isFilteredMode(mode)) return;
      try {
        renderFiltered(v, v.videoWidth, v.videoHeight, PRESETS[mode].params, new Date(), PREVIEW_EDGE, frame++, { low, out });
      } catch {
        // 一時的に描けないフレームは飛ばす
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const save = useCallback(async (src: CanvasImageSource, w: number, h: number) => {
    setBusy(true);
    setResult(null);
    try {
      const takenAt = new Date();
      const original = await toJpeg(renderOriginal(src, w, h));
      // 「きれい」はフィルターをかけず、日付だけ入れる（元の写真は日付なしで残す）
      const filtered = await toJpeg(isFilteredMode(preset)
        ? renderFiltered(src, w, h, PRESETS[preset].params, takenAt)
        : renderStamped(src, w, h, takenAt));
      const { place } = await getPhotoStore().add({ original, filtered, filter: preset, takenAt, coords });
      setResult({ kind: "saved", place: place ? place.cityName : null, photo: filtered, takenAt: takenAt.toISOString(), isVideo: false });
    } catch (e) {
      setResult({ kind: "error", message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }, [preset, coords]);

  const shoot = () => {
    const v = videoRef.current;
    if (kind === "video") {
      if (recorder.recording) recorder.stop();
      else {
        setResult(null);
        recorder.start(preset);
      }
      return;
    }
    if (v && v.videoWidth) save(v, v.videoWidth, v.videoHeight);
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    await save(bmp, bmp.width, bmp.height);
    bmp.close();
  };

  return (
    <main className="fixed inset-0 flex flex-col bg-black text-white">
      <header className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),12px)] pb-2">
        <Link href="/" className="rounded px-2 py-1 text-sm text-white/80">地図にもどる</Link>
        <p className="dot text-xs text-white/70" aria-live="polite">
          {coords ? "位置OK" : status === "pending" ? "位置をさがしています…" : "位置なし・場所未設定で保存します"}
        </p>
      </header>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden">
        {/* display:none だと iOS Safari がフレームを更新しないことがあるので、見えない大きさで置いておく */}
        {/* 「きれい」は映像をそのまま見せ、日付だけ重ねる */}
        <div className={!cameraError && !isFilteredMode(preset) ? "relative max-h-full max-w-full" : "pointer-events-none absolute h-px w-px opacity-0"}>
          <video ref={videoRef} playsInline muted autoPlay aria-hidden className="block max-h-full max-w-full" />
          {!cameraError && !isFilteredMode(preset) && <DateOverlay />}
        </div>
        {cameraError ? (
          <p className="max-w-xs px-6 text-center text-sm leading-relaxed text-white/80">{cameraError}</p>
        ) : (
          <canvas ref={previewRef} className={isFilteredMode(preset) ? "max-h-full max-w-full object-contain" : "hidden"} aria-label="フィルターがかかったプレビュー" />
        )}
        {recorder.recording && (
          <p role="status" className="dot absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/60 px-3 py-1 text-sm">
            <span aria-hidden className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
            {formatDuration(recorder.elapsedMs)} / {formatDuration(MAX_RECORD_MS)}
          </p>
        )}
        {result && (
          <div role="status" className="absolute inset-x-4 bottom-4 rounded-lg bg-print p-4 text-ink shadow-lg">
            {result.kind === "saved" ? (
              <>
                <p className="font-bold">
                  {result.isVideo ? "動画を" : ""}{result.place ? `${result.place}に記録しました` : "場所未設定で保存しました"}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <Link href="/" className="rounded bg-ink px-3 py-2 text-print">地図を見る</Link>
                  <button onClick={() => setResult(null)} className="rounded border border-ink/30 px-3 py-2">続けて撮る</button>
                  <SaveToDeviceButton blob={result.photo} takenAt={result.takenAt} className="rounded border border-ink/30 px-3 py-2" />
                </div>
              </>
            ) : (
              <p className="text-sm text-red-700">{result.message}</p>
            )}
          </div>
        )}
      </div>

      <footer className="flex flex-col items-center gap-3 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),16px)]">
        <div className="flex rounded-full bg-white/10 p-0.5 text-xs" role="radiogroup" aria-label="写真か動画か">
          {([["photo", "写真"], ["video", "動画"]] as const).map(([id, label]) => (
            <button key={id} role="radio" aria-checked={kind === id} onClick={() => setKind(id)} disabled={recorder.recording}
              className={`rounded-full px-4 py-1 ${kind === id ? "bg-white text-black" : "text-white/80"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2" role="radiogroup" aria-label="撮影モード">
          {MODES.map(({ id, label }) => (
            <button key={id} role="radio" aria-checked={preset === id} onClick={() => setPreset(id)} disabled={recorder.recording}
              className={`rounded-full px-3 py-1 text-sm ${preset === id ? "bg-stamp text-black" : "bg-white/10 text-white/80"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="relative flex w-full items-center justify-center">
          {kind === "photo" && (
            <button onClick={() => fileRef.current?.click()} disabled={busy} className="absolute left-2 text-xs text-white/70">
              写真を選ぶ
            </button>
          )}
          <button className="shutter relative flex items-center justify-center disabled:opacity-50" onClick={shoot} disabled={busy || !!cameraError}
            aria-label={kind === "photo" ? "撮影する" : recorder.recording ? "録画を止める" : "録画する"}>
            {kind === "video" && (
              <span aria-hidden className={recorder.recording ? "h-6 w-6 rounded-sm bg-red-600" : "h-9 w-9 rounded-full bg-red-600"} />
            )}
          </button>
          {busy && <span className="dot absolute right-4 text-xs text-stamp">{kind === "video" ? "保存中…" : "現像中…"}</span>}
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      </footer>
    </main>
  );
}
