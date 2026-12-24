"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { geoMercator, geoPath } from "d3-geo";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import { fillFor } from "@/lib/map/scale";
import { IDENTITY, svgTransform, tweenTransform, USER_MAX_K, userZoomLimits, zoomTo, type Transform } from "@/lib/map/zoom";
import { prefTapTarget } from "@/lib/map/tap";
import { focusBounds, withoutRemoteIslands, type Bounds } from "@/lib/map/bounds";
import type { PhotoDTO } from "@/lib/photos/repo";
import { getPhotoStore, type Stats } from "@/lib/photos/store";
import { useTopo } from "./useTopo";

type PrefProps = { prefCode: string; prefName: string };
type CityProps = { code: string; cityName: string };

const W = 800, H = 900;
const ANIM_MS = 600;

/** onReset / onLogout を渡すと、デモ版の「デモをリセット」「ログアウト」ボタンを出す */
export function JapanMap({ stats, onReset, onLogout }: { stats: Stats; onReset?: () => void; onLogout?: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const pref = params.get("pref");
  const japan = useTopo<PrefProps>("japan", "prefs");
  const cities = useTopo<CityProps>(pref, "cities");
  const [pins, setPins] = useState<PhotoDTO[]>([]);
  // 指での拡大・移動。Safari のページ拡大ではなく地図だけを動かす（県を切り替えると元に戻す）
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [user, setUser] = useState({ k: 1, x: 0, y: 0 });
  // 指で動かしている最中だけアニメーションを止めて、指に追従させる
  const [gesturing, setGesturing] = useState(false);

  const projection = useMemo(
    () => (japan.fc ? geoMercator().fitExtent([[16, 16], [W - 16, H - 16]], withoutRemoteIslands(japan.fc)) : null),
    [japan.fc],
  );
  // 拡大は最大40倍なので小数2桁で十分（既定の3桁より SVG が軽くなる）
  const path = useMemo(() => (projection ? geoPath(projection).digits(2) : null), [projection]);
  // 線の文字列は重いので、データが変わったときだけ作る（ピン取得などの再描画で作り直さない）
  const prefD = useMemo(() => (path && japan.fc ? japan.fc.features.map((f) => path(f) ?? "") : []), [path, japan.fc]);
  const cityD = useMemo(() => (path && cities.fc ? cities.fc.features.map((c) => path(c) ?? "") : []), [path, cities.fc]);

  const selected = japan.fc?.features.find((f) => f.properties.prefCode === pref) ?? null;
  // 写真のある市区町村は、本体から離れた島でも拡大範囲に入れる
  const photoBounds = useMemo(
    () => (path && cities.fc ? cities.fc.features.filter((c) => stats.cities[c.properties.code]).map((c) => path.bounds(c) as Bounds) : []),
    [path, cities.fc, stats.cities],
  );
  const t = selected && path ? zoomTo(focusBounds(selected, path, photoBounds), W, H, 0.86) : IDENTITY;
  // 県の拡大（t）の上に指での拡大（user）を重ねた1つの変換にする。
  // SVG の中で CSS の変換を入れ子にすると、ブラウザによって押した位置の判定がずれるため
  const v = { k: user.k * t.k, x: user.x + user.k * t.x, y: user.y + user.k * t.y };

  const hasMap = Boolean(path && japan.fc);

  // 拡大は SVG の transform 属性で1コマずつ描き直す。
  // CSS の transform で動かすと、iPhone の Safari が拡大後に一部のタイルを描き直さず、境界線が欠けることがあるため
  const gRef = useRef<SVGGElement>(null);
  const shown = useRef<Transform>(IDENTITY);
  useLayoutEffect(() => {
    const g = gRef.current;
    if (!g) return;
    const to = { k: v.k, x: v.x, y: v.y };
    const paint = (tr: Transform) => { shown.current = tr; g.setAttribute("transform", svgTransform(tr)); };
    // 指で動かしている間はそのまま追従させる
    if (gesturing) return paint(to);
    const from = shown.current;
    if (from.k === to.k && from.x === to.x && from.y === to.y) return paint(to);
    const start = performance.now();
    let raf = requestAnimationFrame(function step(now) {
      const p = (now - start) / ANIM_MS;
      paint(tweenTransform(from, to, p));
      if (p < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [v.k, v.x, v.y, gesturing, hasMap]);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, USER_MAX_K])
      .translateExtent([[0, 0], [W, H]])
      .on("start", (e) => { if (e.sourceEvent) setGesturing(true); })
      .on("zoom", (e) => setUser({ k: e.transform.k, x: e.transform.x, y: e.transform.y }))
      .on("end", () => setGesturing(false));
    zoomRef.current = z;
    // ダブルタップは県を開く操作と重なるので拡大に使わない
    select(svg).call(z).on("dblclick.zoom", null);
    return () => { select(svg).on(".zoom", null); zoomRef.current = null; };
  }, [hasMap]);

  // 県の画面では、縮めて日本全体を見渡し、遠くの県にも移れるようにする
  useEffect(() => {
    const z = zoomRef.current;
    if (!z) return;
    const lim = userZoomLimits({ k: t.k, x: t.x, y: t.y }, W, H);
    z.scaleExtent(lim.scaleExtent).translateExtent(lim.translateExtent);
  }, [t.k, t.x, t.y, hasMap]);

  // 県を開いた・切り替えた・全国に戻ったときは、指での拡大を解除してから県の拡大に任せる
  useEffect(() => {
    if (svgRef.current && zoomRef.current) select(svgRef.current).call(zoomRef.current.transform, zoomIdentity);
  }, [pref]);

  useEffect(() => {
    if (!pref) return;
    let alive = true;
    getPhotoStore().listByPref(pref).then((p) => alive && setPins(p), () => alive && setPins([]));
    return () => { alive = false; };
  }, [pref]);

  const maxPref = Math.max(0, ...Object.values(stats.prefs));
  const maxCity = Math.max(0, ...Object.values(stats.cities));
  const visitedPrefs = Object.keys(stats.prefs).length;
  const visitedCities = Object.keys(stats.cities).length;
  const prefCities = cities.fc?.features ?? [];
  const prefVisited = prefCities.filter((c) => stats.cities[c.properties.code]).length;

  const openPref = (code: string) => router.push(`/?pref=${code}`, { scroll: false });
  const back = () => router.push("/", { scroll: false });

  return (
    <div className="relative flex min-h-dvh flex-col">
      <header className="z-10 flex items-start justify-between gap-3 px-5 pt-[max(env(safe-area-inset-top),16px)]">
        {selected ? (
          <div>
            <button onClick={back} className="text-sm underline underline-offset-4">全国にもどる</button>
            <h1 className="mt-1 text-2xl font-bold">{selected.properties.prefName}</h1>
            <p className="dot text-sm">{prefVisited} / {prefCities.length || "…"} 市区町村</p>
          </div>
        ) : (
          <div>
            <h1 className="dot text-lg">平成フォトマップ</h1>
            <p className="mt-1 text-3xl font-bold leading-none">
              <span className="dot">{visitedPrefs}</span><span className="text-base"> / 47 都道府県</span>
            </p>
            <p className="dot mt-1 text-sm">{visitedCities} 市区町村</p>
          </div>
        )}
        <div className="flex flex-col items-end gap-2">
          {stats.unlocated > 0 && (
            <Link href="/unlocated" className="rounded-full bg-ink px-3 py-1 text-xs text-print">
              場所未設定 {stats.unlocated}
            </Link>
          )}
          {onReset && (
            <button onClick={onReset} className="rounded-full border border-ink px-3 py-1 text-xs">デモをリセット</button>
          )}
          {onLogout && (
            <button onClick={onLogout} className="rounded-full border border-ink px-3 py-1 text-xs">ログアウト</button>
          )}
        </div>
      </header>

      <div className="relative flex-1">
        {japan.error && <p className="p-6 text-sm">{japan.error}。README の「地図データの準備」を実行してください。</p>}
        {path && japan.fc && (
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full touch-none" role="img"
            aria-label={selected ? `${selected.properties.prefName}の地図` : "日本地図"}>
            <g ref={gRef}>
              {japan.fc.features.map((f, i) => {
                const code = f.properties.prefCode;
                const isSel = code === pref;
                return (
                  <path key={code} d={prefD[i]} vectorEffect="non-scaling-stroke"
                    fill={pref && !isSel ? "#eef2ef" : fillFor(stats.prefs[code] ?? 0, maxPref)}
                    stroke="var(--ink)" strokeWidth={isSel ? 1.5 : 0.6} strokeLinejoin="round"
                    className={isSel ? "" : "cursor-pointer"}
                    onClick={() => { const next = prefTapTarget(code, pref); if (next) openPref(next); }}>
                    <title>{f.properties.prefName}{stats.prefs[code] ? ` ${stats.prefs[code]}枚` : ""}</title>
                  </path>
                );
              })}
              {prefCities.map((c, i) => {
                const n = stats.cities[c.properties.code] ?? 0;
                return (
                  <path key={c.properties.code} d={cityD[i]} vectorEffect="non-scaling-stroke"
                    fill={fillFor(n, maxCity)} stroke="var(--ink)" strokeWidth={0.5} strokeOpacity={0.6}
                    className={n ? "cursor-pointer" : ""}
                    onClick={n ? () => router.push(`/city/${c.properties.code}`) : undefined}>
                    <title>{c.properties.cityName}{n ? ` ${n}枚` : ""}</title>
                  </path>
                );
              })}
              {/* 選んだ県の境界線は最後に重ねる。県は番号順に描くので、隣の県や市区町村に線の半分が隠れるため */}
              {selected && (
                <path d={prefD[japan.fc.features.indexOf(selected)]} fill="none" stroke="var(--ink)" strokeWidth={2}
                  strokeLinejoin="round" vectorEffect="non-scaling-stroke" pointerEvents="none" />
              )}
              {pref && pins.map((p) => {
                if (p.lat == null || p.lng == null) return null;
                const xy = projection!([p.lng, p.lat]);
                if (!xy) return null;
                return <circle key={p.id} cx={xy[0]} cy={xy[1]} r={9 / v.k} fill="var(--print)" stroke="var(--ink)" strokeWidth={2.5 / v.k} pointerEvents="none" />;
              })}
            </g>
          </svg>
        )}
        <p className="absolute bottom-2 left-3 text-[10px] opacity-60">出典: 国土数値情報（行政区域データ）を加工</p>
        {!selected && visitedPrefs === 0 && japan.fc && (
          <p className="absolute inset-x-0 bottom-32 text-center text-sm">最初の1枚を撮ると、その県に色がつきます</p>
        )}
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 flex justify-center pb-[max(env(safe-area-inset-bottom),20px)]">
        <Link href="/camera" aria-label="カメラを開く" className="shutter pointer-events-auto block" />
      </div>
    </div>
  );
}
