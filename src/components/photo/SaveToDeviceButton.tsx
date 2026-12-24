"use client";

import { useEffect, useState } from "react";
import { photoFileName, saveToDevice } from "@/lib/photos/saveToDevice";

type Props = { takenAt: string; className?: string } & ({ blob: Blob; url?: never } | { url: string; blob?: never });

/**
 * 「写真に保存」ボタン。iPhone は共有メニューをタップの直後にしか開けないので、
 * url を渡されたときは、押される前に画像を読みこんでおく。
 */
export function SaveToDeviceButton({ takenAt, className, ...src }: Props) {
  const [loaded, setLoaded] = useState<{ url: string; blob: Blob } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!src.url) return;
    let alive = true;
    const url = src.url;
    fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((blob) => alive && setLoaded({ url, blob }), () => alive && setLoaded(null));
    return () => { alive = false; };
  }, [src.url]);

  const blob = src.blob ?? (loaded && loaded.url === src.url ? loaded.blob : null);

  const onClick = async () => {
    if (!blob) return;
    setMessage(null);
    try {
      const r = await saveToDevice(blob, photoFileName(takenAt, blob.type));
      if (r === "downloaded") setMessage("ダウンロードしました");
    } catch {
      setMessage("保存できませんでした");
    }
  };

  return (
    <>
      <button type="button" onClick={onClick} disabled={!blob} className={`${className ?? ""} disabled:opacity-50`}>
        写真に保存
      </button>
      {message && <span role="status" className="text-xs opacity-80">{message}</span>}
    </>
  );
}
