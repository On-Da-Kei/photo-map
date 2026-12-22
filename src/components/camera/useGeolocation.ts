"use client";

import { useEffect, useState } from "react";

export type GeoStatus = "pending" | "ok" | "denied" | "unavailable";

/** 画面を開いている間、現在地を追い続ける。一度取れた座標はエラーが出ても残す */
export function useGeolocation() {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [status, setStatus] = useState<GeoStatus>("pending");

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      let alive = true;
      queueMicrotask(() => alive && setStatus("unavailable"));
      return () => { alive = false; };
    }
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setStatus("ok");
      },
      (err) => setStatus(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  return { coords, status };
}
