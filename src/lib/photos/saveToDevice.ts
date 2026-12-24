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

/** 撮影日時（端末の時刻）からファイル名を作る */
export function photoFileName(takenAt: string): string {
  const d = new Date(takenAt);
  return `heisei-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.jpg`;
}

function browserDownload(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function saveToDevice(
  blob: Blob, name: string,
  env: Env = { nav: navigator as ShareNav, download: browserDownload },
): Promise<"shared" | "downloaded" | "cancelled"> {
  const file = new File([blob], name, { type: blob.type || "image/jpeg" });
  if (env.nav.share && env.nav.canShare?.({ files: [file] })) {
    try {
      await env.nav.share({ files: [file] });
      return "shared";
    } catch (e) {
      // 共有メニューを閉じただけ
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      throw e;
    }
  }
  env.download(blob, name);
  return "downloaded";
}
