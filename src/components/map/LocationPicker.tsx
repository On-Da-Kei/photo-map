"use client";

import { useMemo, useRef, useState } from "react";
import { geoMercator, geoPath } from "d3-geo";
import { IDENTITY, zoomTo } from "@/lib/map/zoom";
import { focusBounds, withoutRemoteIslands } from "@/lib/map/bounds";
import { useTopo } from "./useTopo";

type PrefProps = { prefCode: string; prefName: string };
type CityProps = { code: string; cityName: string };
const W = 800, H = 900;

/** 県をタップ → 拡大 → 撮った地点をタップ。選んだ緯度経度を onPick に返す */
export function LocationPicker({ onPick, onCancel }: { onPick: (lat: number, lng: number) => void; onCancel: () => void }) {
  const [pref, setPref] = useState<string | null>(null);
  const [point, setPoint] = useState<[number, number] | null>(null);
  const gRef = useRef<SVGGElement>(null);
  const japan = useTopo<PrefProps>("japan", "prefs");
  const cities = useTopo<CityProps>(pref, "cities");
  const projection = useMemo(() => (japan.fc ? geoMercator().fitExtent([[16, 16], [W - 16, H - 16]], withoutRemoteIslands(japan.fc)) : null), [japan.fc]);
  const path = useMemo(() => (projection ? geoPath(projection).digits(2) : null), [projection]);
  const selected = japan.fc?.features.find((f) => f.properties.prefCode === pref) ?? null;
  const t = selected && path ? zoomTo(focusBounds(selected, path), W, H, 0.86) : IDENTITY;

  const tapPoint = (e: React.MouseEvent) => {
    const g = gRef.current, m = g?.getScreenCTM();
    if (!g || !m || !projection) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const lnglat = projection.invert!([p.x, p.y]);
    if (lnglat) setPoint(lnglat as [number, number]);
  };

  const xy = point && projection ? projection(point) : null;
  return (
    <div role="dialog" aria-modal="true" aria-label="撮った場所をえらぶ" className="fixed inset-0 z-50 flex flex-col bg-sleeve">
      <div className="flex items-center justify-between p-4 pt-[max(env(safe-area-inset-top),16px)]">
        <button onClick={pref ? () => { setPref(null); setPoint(null); } : onCancel} className="text-sm underline underline-offset-4">
          {pref ? "県をえらびなおす" : "やめる"}
        </button>
        <p className="text-sm">{pref ? "撮った場所をタップ" : "県をタップ"}</p>
      </div>
      <div className="relative flex-1">
        {path && japan.fc && (
          <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full">
            <g ref={gRef} style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.k})`, transformOrigin: "0 0", transition: "transform 500ms ease-out" }}
              onClick={pref ? tapPoint : undefined}>
              {japan.fc.features.map((f) => (
                <path key={f.properties.prefCode} d={path(f) ?? ""} vectorEffect="non-scaling-stroke" fill="var(--print)"
                  stroke="var(--ink)" strokeWidth={0.6} onClick={pref ? undefined : () => setPref(f.properties.prefCode)} />
              ))}
              {cities.fc?.features.map((c) => (
                <path key={c.properties.code} d={path(c) ?? ""} vectorEffect="non-scaling-stroke" fill="var(--print)"
                  stroke="var(--ink)" strokeWidth={0.4} strokeOpacity={0.5} />
              ))}
              {xy && <circle cx={xy[0]} cy={xy[1]} r={9 / t.k} fill="var(--stamp)" stroke="var(--ink)" strokeWidth={2.5 / t.k} />}
            </g>
          </svg>
        )}
      </div>
      <div className="p-4 pb-[max(env(safe-area-inset-bottom),16px)]">
        <button disabled={!point} onClick={() => point && onPick(point[1], point[0])}
          className="w-full rounded bg-ink py-3 font-bold text-print disabled:opacity-40">この場所にする</button>
      </div>
    </div>
  );
}
