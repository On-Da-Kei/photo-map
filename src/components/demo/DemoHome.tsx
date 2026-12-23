"use client";

import { useCallback, useEffect, useState } from "react";
import { JapanMap } from "@/components/map/JapanMap";
import { getPhotoStore, type Stats } from "@/lib/photos/store";
import { resetDemo, seedSamples } from "@/lib/demo/seed";
import { DemoIntro } from "./DemoIntro";

const INTRO_KEY = "demo-intro-seen";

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
      if (localStorage.getItem(INTRO_KEY)) load(seedSamples);
      else setPhase({ kind: "intro" });
    });
  }, [load]);

  const start = () => {
    localStorage.setItem(INTRO_KEY, "1");
    load(seedSamples);
  };

  if (phase.kind === "intro") return <DemoIntro onStart={start} />;
  if (phase.kind === "error") return <p role="alert" className="p-6 text-sm">{phase.message}</p>;
  if (phase.kind !== "ready") return <p className="dot p-6 text-sm">地図をひらいています…</p>;
  return <JapanMap stats={phase.stats} onReset={() => load(resetDemo)} />;
}
