/**
 * 写真を端末に保存する。Web アプリから iPhone の写真アプリへ直接は書きこめないので、
 * 共有メニューを開いて「画像を保存」を選んでもらう。共有できない端末（PC など）ではダウンロードする。
 */

type ShareNav = {
  canShare?: (data: { files: File[] }) => boolean;
  share?: (data: { files: File[] }) => Promise<void>;
};

type Env = { nav: ShareNav; download: (blob: Blob, name: string) => void };

const pad = (n: number) => String(n).padStart(2, "0");

/** 撮影日時（端末の時刻）からファイル名を作る。拡張子はファイルの種類に合わせる */
export function photoFileName(takenAt: string, type = "image/jpeg"): string {
  const d = new Date(takenAt);
  const ext = type.startsWith("video/mp4") ? "mp4" : type.startsWith("video/") ? "webm" : "jpg";
  return `heisei-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.${ext}`;
}

function browserDownload(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const defaultEnv = (): Env => ({ nav: navigator as ShareNav, download: browserDownload });

/** 同じ名前が続いたら -2, -3 … を付ける */
function uniqueNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((n) => {
    const c = (seen.get(n) ?? 0) + 1;
    seen.set(n, c);
    return c === 1 ? n : n.replace(/(\.[^.]+)?$/, (ext) => `-${c}${ext}`);
  });
}

/** 何枚でも1回の共有メニューで渡す。共有できない端末では1枚ずつダウンロードする */
export async function saveManyToDevice(
  items: { blob: Blob; name: string }[], env: Env = defaultEnv(),
): Promise<"shared" | "downloaded" | "cancelled"> {
  const names = uniqueNames(items.map((i) => i.name));
  const files = items.map((i, k) => new File([i.blob], names[k], { type: i.blob.type || "image/jpeg" }));
  if (env.nav.share && env.nav.canShare?.({ files })) {
    try {
      await env.nav.share({ files });
      return "shared";
    } catch (e) {
      // 共有メニューを閉じただけ
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      throw e;
    }
  }
  items.forEach((i, k) => env.download(i.blob, names[k]));
  return "downloaded";
}

export function saveToDevice(blob: Blob, name: string, env: Env = defaultEnv()) {
  return saveManyToDevice([{ blob, name }], env);
}
