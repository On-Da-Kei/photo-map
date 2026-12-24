"use client";

import { useEffect, useState } from "react";
import { UnlocatedList } from "@/components/photo/UnlocatedList";
import { getPhotoStore } from "@/lib/photos/store";
import type { PhotoDTO } from "@/lib/photos/repo";

/** デモ版の「場所が未設定の写真」。一覧はブラウザ内から読む */
export function DemoUnlocated() {
  const [photos, setPhotos] = useState<PhotoDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getPhotoStore().listUnlocated().then(
      (p) => alive && setPhotos(p),
      (e) => alive && setError(e instanceof Error ? e.message : "読みこめませんでした。"),
    );
    return () => { alive = false; };
  }, []);

  if (error) return <p role="alert" className="text-sm">{error}</p>;
  if (!photos) return <p className="dot text-sm">読みこみ中…</p>;
  return <UnlocatedList initial={photos} />;
}
