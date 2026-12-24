"use client";

import { useEffect, useRef } from "react";

/** 削除の確認。「削除する」を押すまで何も消さない */
export function ConfirmDelete({ count, busy, onConfirm, onCancel }: {
  count: number; busy: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // 誤って消さないよう、最初は「やめる」にフォーカスを置く
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-delete-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-6">
      <div className="w-full max-w-xs rounded-lg bg-print p-5 text-ink shadow-lg">
        <p id="confirm-delete-title" className="font-bold">{count}枚を削除します</p>
        <p className="mt-1 text-sm">元に戻せません。</p>
        <div className="mt-4 flex justify-end gap-2 text-sm">
          <button ref={cancelRef} onClick={onCancel} disabled={busy} className="rounded border border-ink/30 px-3 py-2">やめる</button>
          <button onClick={onConfirm} disabled={busy} className="rounded bg-red-700 px-3 py-2 font-bold text-white disabled:opacity-50">
            {busy ? "削除中…" : "削除する"}
          </button>
        </div>
      </div>
    </div>
  );
}
