"use client";

import type { PhotoDTO } from "@/lib/photos/repo";
import { formatDuration } from "@/components/camera/recorder";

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

/** selected を渡すと選択モード：タップで選ぶ／外す（onSelect が呼ばれる）、選んだ写真にチェックを付ける */
export function PhotoGrid({ photos, onSelect, selected }: { photos: PhotoDTO[]; onSelect: (p: PhotoDTO) => void; selected?: Set<string> }) {
  return (
    <div className="flex flex-col gap-6">
      {groupByMonth(photos).map((g) => (
        <section key={g.label}>
          <h2 className="dot mb-2 text-sm">{g.label}</h2>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {g.photos.map((p) => (
              <li key={p.id}>
                <button onClick={() => onSelect(p)}
                  className={`relative block w-full bg-print p-1 pb-3 shadow-[0_1px_2px_rgb(31_42_68/0.25)] ${selected?.has(p.id) ? "outline-3 outline-stamp" : ""}`}
                  aria-pressed={selected ? selected.has(p.id) : undefined}
                  aria-label={`${new Date(p.takenAt).toLocaleDateString("ja-JP")}の${p.videoUrl ? "動画" : "写真"}を${selected ? "選ぶ" : "開く"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.imageUrl} alt="" loading="lazy" className={`aspect-[4/3] w-full object-cover ${selected && !selected.has(p.id) ? "opacity-60" : ""}`} />
                  {p.videoUrl && (
                    <span className="dot absolute bottom-4 left-2 rounded bg-black/65 px-1.5 py-0.5 text-[11px] text-white">
                      ▶ {formatDuration(p.durationMs ?? 0)}
                    </span>
                  )}
                  {selected?.has(p.id) && (
                    <span aria-hidden className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-stamp text-sm font-bold text-black">✓</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
