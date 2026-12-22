"use client";

import type { PhotoDTO } from "@/lib/photos/repo";

export function groupByMonth(photos: PhotoDTO[]) {
  const groups = new Map<string, { label: string; photos: PhotoDTO[] }>();
  const sorted = [...photos].sort((a, b) => b.takenAt.localeCompare(a.takenAt));
  for (const p of sorted) {
    const d = new Date(p.takenAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (!groups.has(key)) groups.set(key, { label: `${d.getFullYear()}年${d.getMonth() + 1}月`, photos: [] });
    groups.get(key)!.photos.push(p);
  }
  return [...groups.values()];
}

export function PhotoGrid({ photos, onSelect }: { photos: PhotoDTO[]; onSelect: (p: PhotoDTO) => void }) {
  return (
    <div className="flex flex-col gap-6">
      {groupByMonth(photos).map((g) => (
        <section key={g.label}>
          <h2 className="dot mb-2 text-sm">{g.label}</h2>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {g.photos.map((p) => (
              <li key={p.id}>
                <button onClick={() => onSelect(p)} className="block w-full bg-print p-1 pb-3 shadow-[0_1px_2px_rgb(31_42_68/0.25)]"
                  aria-label={`${new Date(p.takenAt).toLocaleDateString("ja-JP")}の写真を開く`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.imageUrl} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
