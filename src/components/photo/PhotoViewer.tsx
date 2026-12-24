"use client";

import { useEffect, useState } from "react";
import { isFilteredMode, modeLabel } from "@/lib/filter/heisei";
import type { PhotoDTO } from "@/lib/photos/repo";
import { SaveToDeviceButton } from "./SaveToDeviceButton";

export function PhotoViewer({ photo, onClose }: { photo: PhotoDTO; onClose: () => void }) {
  const [original, setOriginal] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const d = new Date(photo.takenAt);
  const filterLabel = modeLabel(photo.filter);
  const src = original ? photo.originalUrl : photo.imageUrl;
  return (
    <div role="dialog" aria-modal="true" aria-label="写真" className="fixed inset-0 z-50 flex flex-col bg-black/90 text-white">
      <div className="flex items-center justify-between gap-2 p-4 pt-[max(env(safe-area-inset-top),16px)]">
        <button onClick={onClose} className="text-sm">とじる</button>
        <div className="flex items-center gap-2">
          {/* 「きれい」は元の写真しかないので切り替えを出さない */}
          {isFilteredMode(photo.filter) && (
            <button onClick={() => setOriginal((v) => !v)} className="rounded-full bg-white/15 px-3 py-1 text-xs">
              {original ? `${filterLabel}で見る` : "元の写真を見る"}
            </button>
          )}
          {/* いま表示している方（フィルター版か元の写真）を保存する */}
          <SaveToDeviceButton url={src} takenAt={photo.takenAt} className="rounded-full bg-white/15 px-3 py-1 text-xs" />
        </div>
      </div>
      <div className="flex flex-1 items-center justify-center p-2" onClick={onClose}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="max-h-full max-w-full bg-print p-2 pb-6"
          onClick={(e) => e.stopPropagation()} />
      </div>
      <p className="p-4 pb-[max(env(safe-area-inset-bottom),16px)] text-sm text-white/80">
        {d.toLocaleString("ja-JP", { dateStyle: "long", timeStyle: "short" })}　{photo.userName}が撮影
        {photo.cityName ? `　${photo.prefName}${photo.cityName}` : ""}
      </p>
    </div>
  );
}
