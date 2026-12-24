import { buildUploadForm } from "@/components/camera/capture";
import type { PhotoDTO } from "@/lib/photos/repo";
import type { PhotoStore, Stats } from "./store";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("読みこめませんでした。");
  return res.json() as Promise<T>;
}

/** 家族用：自宅 PC のサーバー（/api/photos）に保存する */
export const apiStore: PhotoStore = {
  stats: () => getJson<Stats>("/api/stats"),
  listByPref: (prefCode) => getJson<PhotoDTO[]>(`/api/photos?pref=${encodeURIComponent(prefCode)}`),
  listByCity: (cityCode) => getJson<PhotoDTO[]>(`/api/photos?city=${encodeURIComponent(cityCode)}`),
  listUnlocated: () => getJson<PhotoDTO[]>("/api/photos?unlocated=1"),
  async add(p) {
    const res = await fetch("/api/photos", { method: "POST", body: buildUploadForm(p) });
    if (res.status === 401) throw new Error("ログインが切れました。もう一度ログインしてください。");
    if (!res.ok) throw new Error("保存できませんでした。電波の良い所でもう一度撮ってください。");
    const { place } = await res.json();
    return { place: place ?? null };
  },
  async remove(id) {
    const res = await fetch(`/api/photos/${encodeURIComponent(id)}`, { method: "DELETE" });
    return res.ok;
  },
  async setLocation(id, lat, lng) {
    const res = await fetch(`/api/photos/${id}`, { method: "PATCH", body: JSON.stringify({ lat, lng }) });
    if (!res.ok) return null;
    const { place } = await res.json();
    return { place: place ?? null };
  },
};
