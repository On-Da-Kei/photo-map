"use client";

/** デモ版の最初の画面 */
export function DemoIntro({ onStart }: { onStart: () => void }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="dot text-3xl text-ink">平成フォトマップ</h1>
      <p className="max-w-xs text-sm leading-relaxed">デモ版です。写真はこの端末の中にだけ保存されます。</p>
      <button onClick={onStart} className="rounded bg-ink px-6 py-2 text-print">試してみる</button>
    </main>
  );
}
