"use client";

import { useEffect, useRef, useState } from "react";
import { isFilteredMode, modeLabel } from "@/lib/filter/heisei";
import type { PhotoDTO } from "@/lib/photos/repo";
import { SaveToDeviceButton } from "./SaveToDeviceButton";
import { swipeDirection } from "@/lib/photos/swipe";

type Props = {
  photo: PhotoDTO;
  onClose: () => void;
  onDelete?: () => void;
  /** 前後の写真へ。端では渡さない */
  onPrev?: () => void;
  onNext?: () => void;
  /** 「3 / 12」の表示用 */
  position?: { index: number; total: number };
};

export function PhotoViewer({ photo, onClose, onDelete, onPrev, onNext, position }: Props) {
  const [original, setOriginal] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") onPrev?.();
      else if (e.key === "ArrowRight") onNext?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onPrev, onNext]);

  // 横スライドで前後の写真へ。指に合わせて写真をずらし、離したときに切り替える
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const moved = useRef(false);
  const [dragX, setDragX] = useState(0);
  const onPointerDown = (e: React.PointerEvent) => {
    if (!e.isPrimary) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    moved.current = false;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      moved.current = true;
      // 端では先がないことが分かるよう、少しだけ動かす
      const atEdge = (dx < 0 && !onNext) || (dx > 0 && !onPrev);
      setDragX(atEdge ? dx / 4 : dx);
    }
  };
  const onPointerEnd = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    setDragX(0);
    if (!s || s.id !== e.pointerId) return;
    const dir = swipeDirection(e.clientX - s.x, e.clientY - s.y);
    if (dir === "next") onNext?.();
    else if (dir === "prev") onPrev?.();
  };
  // スライドした直後のクリックで閉じたり再生が止まったりしないようにする
  const stopIfSwiped = (e: React.MouseEvent) => {
    if (moved.current) {
      e.stopPropagation();
      e.preventDefault();
      moved.current = false;
    }
  };

  const d = new Date(photo.takenAt);
  const filterLabel = modeLabel(photo.filter);
  const src = original ? photo.originalUrl : photo.imageUrl;
  const isVideo = Boolean(photo.videoUrl);
  return (
    <div role="dialog" aria-modal="true" aria-label="写真" className="fixed inset-0 z-50 flex flex-col bg-black/90 text-white">
      <div className="flex items-center justify-between gap-2 p-4 pt-[max(env(safe-area-inset-top),16px)]">
        <div className="flex items-center gap-3">
          <button onClick={onClose} className="text-sm">とじる</button>
          {position && position.total > 1 && (
            <span className="dot text-xs text-white/70">{position.index + 1} / {position.total}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* 動画には「元の写真」がないので切り替えを出さない */}
          {!isVideo && <button onClick={() => setOriginal((v) => !v)} className="rounded-full bg-white/15 px-3 py-1 text-xs">
            {isFilteredMode(photo.filter)
              ? (original ? `${filterLabel}で見る` : "元の写真を見る")
              : (original ? "日付ありで見る" : "日付なしで見る")}
          </button>}
          {/* いま表示している方（フィルター版か元の写真）を保存する */}
          <SaveToDeviceButton url={photo.videoUrl ?? src} takenAt={photo.takenAt} className="rounded-full bg-white/15 px-3 py-1 text-xs" />
        </div>
      </div>
      <div className="flex flex-1 touch-pan-y items-center justify-center overflow-hidden p-2"
        onClickCapture={stopIfSwiped} onClick={onClose}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
        style={{ transform: `translateX(${dragX}px)`, transition: dragX ? "none" : "transform 200ms ease-out" }}>
        {photo.videoUrl ? (
          <video src={photo.videoUrl} poster={photo.imageUrl} controls playsInline autoPlay
            className="max-h-full max-w-full bg-print p-2 pb-6" onClick={(e) => e.stopPropagation()} />
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" draggable={false} className="max-h-full max-w-full bg-print p-2 pb-6 select-none"
              onClick={(e) => e.stopPropagation()} />
          </>
        )}
      </div>
      <div className="flex items-end justify-between gap-3 p-4 pb-[max(env(safe-area-inset-bottom),16px)]">
        <p className="text-sm text-white/80">
          {d.toLocaleString("ja-JP", { dateStyle: "long", timeStyle: "short" })}　{photo.userName}が撮影
          {photo.cityName ? `　${photo.prefName}${photo.cityName}` : ""}
        </p>
        {onDelete && <button onClick={onDelete} className="shrink-0 rounded-full bg-white/15 px-3 py-1 text-xs">削除</button>}
      </div>
    </div>
  );
}
