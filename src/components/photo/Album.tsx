"use client";

import { useRef, useState } from "react";
import type { PhotoDTO } from "@/lib/photos/repo";
import { photoFileName, saveManyToDevice } from "@/lib/photos/saveToDevice";
import { PhotoGrid } from "./PhotoGrid";
import { PhotoViewer } from "./PhotoViewer";

export function Album({ photos }: { photos: PhotoDTO[] }) {
  const [open, setOpen] = useState<PhotoDTO | null>(null);
  // null のときは普通の表示、Set のときは選択モード
  const [selected, setSelected] = useState<Set<string> | null>(null);
  // iPhone は共有メニューをタップの直後にしか開けないので、選んだ時点で画像を読みこんでおく
  const blobs = useRef(new Map<string, Promise<Blob>>());
  const [ready, setReady] = useState(new Set<string>());
  const [message, setMessage] = useState<string | null>(null);

  const load = (p: PhotoDTO) => {
    if (blobs.current.has(p.id)) return;
    const req = fetch(p.imageUrl).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))));
    blobs.current.set(p.id, req);
    req.then(
      () => setReady((s) => new Set(s).add(p.id)),
      () => blobs.current.delete(p.id), // 次に選び直したときに読み直す
    );
  };

  const toggle = (p: PhotoDTO) => {
    setMessage(null);
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(p.id)) next.delete(p.id);
      else next.add(p.id);
      return next;
    });
    load(p);
  };

  const exitSelect = () => {
    setSelected(null);
    setMessage(null);
  };

  const chosen = selected ? photos.filter((p) => selected.has(p.id)) : [];
  const allReady = chosen.length > 0 && chosen.every((p) => ready.has(p.id));

  const save = async () => {
    setMessage(null);
    try {
      const items = await Promise.all(chosen.map(async (p) => ({ blob: await blobs.current.get(p.id)!, name: photoFileName(p.takenAt) })));
      const r = await saveManyToDevice(items);
      if (r === "cancelled") return;
      setMessage(r === "downloaded" ? `${items.length}枚をダウンロードしました` : null);
      if (r === "shared") exitSelect();
    } catch {
      setMessage("保存できませんでした");
    }
  };

  return (
    <>
      <div className="mb-3 flex justify-end">
        <button onClick={selected ? exitSelect : () => setSelected(new Set())}
          className="rounded-full border border-ink/30 px-3 py-1 text-sm">
          {selected ? "やめる" : "選ぶ"}
        </button>
      </div>
      {/* 選択中は下の保存バーに最後の列が隠れないよう余白を足す */}
      <div className={selected ? "pb-24" : ""}>
        <PhotoGrid photos={photos} onSelect={selected ? toggle : setOpen} selected={selected ?? undefined} />
      </div>
      {selected && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 bg-ink px-4 pt-3 pb-[max(env(safe-area-inset-bottom),12px)] text-print">
          <span className="text-sm" aria-live="polite">{message ?? (chosen.length ? `${chosen.length}枚を選択中` : "保存する写真をタップ")}</span>
          <button onClick={save} disabled={!allReady} className="rounded bg-stamp px-4 py-2 text-sm font-bold text-black disabled:opacity-40">
            {chosen.length > 0 && !allReady ? "読みこみ中…" : "写真に保存"}
          </button>
        </div>
      )}
      {open && <PhotoViewer photo={open} onClose={() => setOpen(null)} />}
    </>
  );
}
