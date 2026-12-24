import { PRESETS, type PresetId } from "@/lib/filter/heisei";
import { renderFiltered, renderOriginal, toJpeg } from "@/components/camera/capture";
import { openLocalDb } from "./localDb";
import { SAMPLES } from "./samples";
import { clearDeletedSamples, deletedSamples } from "./deletedSamples";

export const SAMPLE_NAME = "サンプル";

export type SeedDeps = {
  fetchImage: (file: string) => Promise<Blob>;
  /** 元画像から、保存用の元写真と平成フィルター＋日付スタンプ付きの写真を作る */
  develop: (img: Blob, filter: PresetId, takenAt: Date) => Promise<{ original: Blob; filtered: Blob }>;
};

const browserDeps: SeedDeps = {
  async fetchImage(file) {
    const res = await fetch(`/demo/${file}`);
    if (!res.ok) throw new Error("サンプル写真を読みこめませんでした。");
    return res.blob();
  },
  async develop(img, filter, takenAt) {
    const bmp = await createImageBitmap(img);
    try {
      const [original, filtered] = await Promise.all([
        toJpeg(renderOriginal(bmp, bmp.width, bmp.height)),
        toJpeg(renderFiltered(bmp, bmp.width, bmp.height, PRESETS[filter].params, takenAt)),
      ]);
      return { original, filtered };
    } finally {
      bmp.close();
    }
  },
};

/** 足りないサンプルだけを入れる（開き直しても増えず、途中で失敗した分は次に入れ直す） */
export async function seedSamples(deps: SeedDeps = browserDeps): Promise<void> {
  const db = await openLocalDb();
  const have = new Set([...(await db.all()).map((p) => p.id), ...deletedSamples()]);
  for (const s of SAMPLES.filter((x) => !have.has(x.id))) {
    const takenAt = new Date(s.takenAt);
    const { original, filtered } = await deps.develop(await deps.fetchImage(s.file), s.filter, takenAt);
    await db.put({
      id: s.id, userName: SAMPLE_NAME, filter: s.filter, takenAt: takenAt.toISOString(),
      lat: s.lat, lng: s.lng, place: s.place, original, filtered, sample: true,
    });
  }
}

/** ゲストの写真を消して、サンプルだけの状態に戻す */
export async function resetDemo(deps: SeedDeps = browserDeps): Promise<void> {
  await (await openLocalDb()).clear();
  clearDeletedSamples();
  await seedSamples(deps);
}
