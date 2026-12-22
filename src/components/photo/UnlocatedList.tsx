"use client";

import Link from "next/link";
import { useState } from "react";
import type { PhotoDTO } from "@/lib/photos/repo";
import { LocationPicker } from "@/components/map/LocationPicker";
import { PhotoGrid } from "./PhotoGrid";

export function UnlocatedList({ initial }: { initial: PhotoDTO[] }) {
  const [photos, setPhotos] = useState(initial);
  const [target, setTarget] = useState<PhotoDTO | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const pick = async (lat: number, lng: number) => {
    if (!target) return;
    const res = await fetch(`/api/photos/${target.id}`, { method: "PATCH", body: JSON.stringify({ lat, lng }) });
    const body = res.ok ? await res.json() : null;
    setTarget(null);
    if (!body) return setMessage("保存できませんでした。もう一度えらんでください。");
    if (!body.place) return setMessage("その場所は市区町村の外でした。陸の上をえらんでください。");
    setPhotos((ps) => ps.filter((p) => p.id !== target.id));
    setMessage(`${body.place.cityName}に記録しました`);
  };

  return (
    <>
      {message && <p role="status" className="mb-4 rounded bg-print p-3 text-sm">{message}</p>}
      {photos.length ? (
        <PhotoGrid photos={photos} onSelect={setTarget} />
      ) : (
        <p className="text-sm">場所が未設定の写真はありません。<Link href="/" className="underline">地図にもどる</Link></p>
      )}
      {target && <LocationPicker onPick={pick} onCancel={() => setTarget(null)} />}
    </>
  );
}
