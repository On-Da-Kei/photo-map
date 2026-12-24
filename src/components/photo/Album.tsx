"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { PhotoDTO } from "@/lib/photos/repo";
import { photoFileName, saveManyToDevice } from "@/lib/photos/saveToDevice";
import { getPhotoStore } from "@/lib/photos/store";
import { removeMany } from "@/lib/photos/removeMany";
import { ConfirmDelete } from "./ConfirmDelete";
import { groupByMonth, PhotoGrid } from "./PhotoGrid";
import { neighbor } from "@/lib/photos/swipe";
import { PhotoViewer } from "./PhotoViewer";

/** onRemoved を渡すと、消した写真をそこへ知らせる（デモ版）。渡さなければサーバーから読み直す（家族用） */
export function Album({ photos: all, onRemoved }: { photos: PhotoDTO[]; onRemoved?: (ids: string[]) => void }) {
  const router = useRouter();
  // 消した写真は、読み直しを待たずにすぐ見えなくする
  const [gone, setGone] = useState(new Set<string>());
  const photos = all.filter((p) => !gone.has(p.id));
  const [open, setOpen] = useState<PhotoDTO | null>(null);
  // 前後の移動は、アルバムに並んでいる順（月ごと・新しい順）にする
  const order = groupByMonth(photos).flatMap((g) => g.photos);
  const ids = order.map((p) => p.id);
  const go = (dir: "next" | "prev") => {
    const id = open && neighbor(ids, open.id, dir);
    const next = id ? order.find((p) => p.id === id) : null;
    if (next) setOpen(next);
  };
  // 消す前の確認に出す写真
  const [confirm, setConfirm] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  // null のときは普通の表示、Set のときは選択モード
  const [selected, setSelected] = useState<Set<string> | null>(null);
  // iPhone は共有メニューをタップの直後にしか開けないので、選んだ時点で画像を読みこんでおく
  const blobs = useRef(new Map<string, Promise<Blob>>());
  const [ready, setReady] = useState(new Set<string>());
  const [message, setMessage] = useState<string | null>(null);

  const load = (p: PhotoDTO) => {
    if (blobs.current.has(p.id)) return;
    // 動画は動画そのものを保存する
    const req = fetch(p.videoUrl ?? p.imageUrl).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))));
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
      const items = await Promise.all(chosen.map(async (p) => {
        const blob = await blobs.current.get(p.id)!;
        return { blob, name: photoFileName(p.takenAt, blob.type) };
      }));
      const r = await saveManyToDevice(items);
      if (r === "cancelled") return;
      setMessage(r === "downloaded" ? `${items.length}枚をダウンロードしました` : null);
      if (r === "shared") exitSelect();
    } catch {
      setMessage("保存できませんでした");
    }
  };

  const remove = async (ids: string[]) => {
    setDeleting(true);
    const { removed, failed } = await removeMany(ids, (id) => getPhotoStore().remove(id));
    setDeleting(false);
    setConfirm(null);
    setGone((g) => new Set([...g, ...removed]));
    if (open && removed.includes(open.id)) setOpen(null);
    if (removed.length) {
      if (onRemoved) onRemoved(removed);
      else router.refresh();
    }
    if (failed) setMessage(`${failed}枚を削除できませんでした`);
    else exitSelect();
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
          <span className="text-sm" aria-live="polite">{message ?? (chosen.length ? `${chosen.length}枚を選択中` : "写真をタップして選ぶ")}</span>
          <div className="flex gap-2">
            <button onClick={() => setConfirm(chosen.map((p) => p.id))} disabled={!chosen.length}
              className="rounded border border-print/40 px-3 py-2 text-sm disabled:opacity-40">
              削除
            </button>
            <button onClick={save} disabled={!allReady} className="rounded bg-stamp px-4 py-2 text-sm font-bold text-black disabled:opacity-40">
              {chosen.length > 0 && !allReady ? "読みこみ中…" : "写真に保存"}
            </button>
          </div>
        </div>
      )}
      {open && (
        <PhotoViewer key={open.id} photo={open} onClose={() => setOpen(null)} onDelete={() => setConfirm([open.id])}
          onPrev={neighbor(ids, open.id, "prev") ? () => go("prev") : undefined}
          onNext={neighbor(ids, open.id, "next") ? () => go("next") : undefined}
          position={{ index: ids.indexOf(open.id), total: ids.length }} />
      )}
      {confirm && <ConfirmDelete count={confirm.length} busy={deleting} onConfirm={() => remove(confirm)} onCancel={() => setConfirm(null)} />}
    </>
  );
}
