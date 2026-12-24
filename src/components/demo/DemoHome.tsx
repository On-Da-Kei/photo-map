"use client";

import { useCallback, useEffect, useState } from "react";
import { JapanMap } from "@/components/map/JapanMap";
import { getPhotoStore, type Stats } from "@/lib/photos/store";
import { resetDemo, seedSamples } from "@/lib/demo/seed";
import { clearIntroSeen, hasSeenIntro, markIntroSeen } from "@/lib/demo/introFlag";
import { DemoIntro } from "./DemoIntro";

type Phase = { kind: "checking" } | { kind: "intro" } | { kind: "loading" } | { kind: "ready"; stats: Stats } | { kind: "error"; message: string };

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "読みこめませんでした。");

/** デモ版のトップ：初回は案内 → サンプルを入れて地図を出す */
export function DemoHome() {
  const [phase, setPhase] = useState<Phase>({ kind: "checking" });

  const load = useCallback((prepare: () => Promise<void>) => {
    setPhase({ kind: "loading" });
    prepare()
      .then(() => getPhotoStore().stats())
      .then((stats) => setPhase({ kind: "ready", stats }), (e) => setPhase({ kind: "error", message: errorMessage(e) }));
  }, []);

  useEffect(() => {
    // localStorage はブラウザでしか読めないので、表示後に確認する
    queueMicrotask(() => {
      if (hasSeenIntro()) load(seedSamples);
      else setPhase({ kind: "intro" });
    });
  }, [load]);

  const start = () => {
    markIntroSeen();
    load(seedSamples);
  };

  // 本物のアプリでログイン画面に戻るのと同じく、案内画面に戻す（撮った写真は残す）
  const logout = () => {
    clearIntroSeen();
    setPhase({ kind: "intro" });
  };

  if (phase.kind === "intro") return <DemoIntro onStart={start} />;
  if (phase.kind === "error")
    return (
      <div className="flex flex-col items-start gap-3 p-6">
        <p role="alert" className="text-sm">{phase.message}</p>
        <button type="button" onClick={() => load(seedSamples)} className="rounded-full border border-ink px-3 py-1 text-xs">
          もう一度読みこむ
        </button>
      </div>
    );
  if (phase.kind !== "ready") return <p className="dot p-6 text-sm">地図をひらいています…</p>;
  return <JapanMap stats={phase.stats} onReset={() => load(resetDemo)} onLogout={logout} />;
}
