"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Album } from "@/components/photo/Album";
import { loadTopo } from "@/components/map/useTopo";
import { getPhotoStore } from "@/lib/photos/store";
import type { PhotoDTO } from "@/lib/photos/repo";

type State =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "error"; message: string }
  | { kind: "ready"; prefCode: string; prefName: string; cityName: string; photos: PhotoDTO[] };

/** デモ版の市区町村アルバム。名前は地図ファイルから、写真はブラウザ内から読む */
export function DemoCity({ code }: { code: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let alive = true;
    const prefCode = code.slice(0, 2);
    Promise.all([
      loadTopo<{ prefCode: string; prefName: string }>("japan", "prefs"),
      loadTopo<{ code: string; cityName: string }>(prefCode, "cities"),
      getPhotoStore().listByCity(code),
    ]).then(
      ([prefs, cities, photos]) => {
        if (!alive) return;
        const pref = prefs.features.find((f) => f.properties.prefCode === prefCode);
        const city = cities.features.find((f) => f.properties.code === code);
        if (!pref || !city) return setState({ kind: "missing" });
        setState({ kind: "ready", prefCode, prefName: pref.properties.prefName, cityName: city.properties.cityName, photos });
      },
      (e) => alive && setState(e instanceof Error && e.name === "LocalDbUnavailable" ? { kind: "error", message: e.message } : { kind: "missing" }),
    );
    return () => { alive = false; };
  }, [code]);

  return (
    <main className="mx-auto w-full max-w-2xl px-5 pt-[max(env(safe-area-inset-top),16px)] pb-16">
      {state.kind === "loading" && <p className="dot text-sm">アルバムをひらいています…</p>}
      {state.kind === "error" && <p role="alert" className="text-sm">{state.message}</p>}
      {state.kind === "missing" && (
        <p className="text-sm">この市区町村は見つかりませんでした。<Link href="/" className="underline">地図にもどる</Link></p>
      )}
      {state.kind === "ready" && (
        <>
          <Link href={`/?pref=${state.prefCode}`} className="text-sm underline underline-offset-4">{state.prefName}の地図にもどる</Link>
          <h1 className="mt-2 text-2xl font-bold">{state.cityName}</h1>
          <p className="dot mb-6 text-sm">{state.prefName}　{state.photos.length}枚</p>
          {state.photos.length ? <Album photos={state.photos} onRemoved={(ids) => setState({ ...state, photos: state.photos.filter((p) => !ids.includes(p.id)) })} /> : <p className="text-sm">この市区町村の写真はまだありません。</p>}
        </>
      )}
    </main>
  );
}
