"use client";

import { useEffect, useState } from "react";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { FeatureCollection, Geometry } from "geojson";

const cache = new Map<string, Promise<FeatureCollection>>();

/** /topo/{name}.json の objects[object] を GeoJSON にして返す（同じファイルは1回だけ取得） */
export function loadTopo<P>(name: string, object: string): Promise<FeatureCollection<Geometry, P>> {
  const key = `${name}:${object}`;
  if (!cache.has(key)) {
    const p = fetch(`/topo/${name}.json`).then(async (r) => {
      if (!r.ok) throw new Error(`地図データ ${name}.json が見つかりません`);
      const topo = (await r.json()) as Topology;
      return feature(topo, topo.objects[object] as GeometryCollection) as FeatureCollection;
    });
    // 失敗（電波切れなど）は覚えておかず、次に呼ばれたときにもう一度取りに行く
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key)! as Promise<FeatureCollection<Geometry, P>>;
}

export function useTopo<P>(name: string | null, object: string) {
  const [data, setData] = useState<{ name: string; fc: FeatureCollection<Geometry, P> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!name) return;
    let alive = true;
    loadTopo<P>(name, object).then((fc) => alive && setData({ name, fc }), (e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [name, object]);
  return { fc: data && data.name === name ? data.fc : null, error };
}
