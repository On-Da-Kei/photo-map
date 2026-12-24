import { LocalStorage } from "./local";
import { R2Storage } from "./r2";
import type { Storage } from "./types";

export type { Storage } from "./types";

let instance: Storage | undefined;

export function getStorage(): Storage {
  if (instance) return instance;
  const env = process.env;
  if (env.STORAGE === "r2") {
    const { R2_BUCKET, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = env;
    if (!R2_BUCKET || !R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) throw new Error("R2 の環境変数が足りません");
    instance = new R2Storage(R2_BUCKET, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY);
  } else {
    instance = new LocalStorage(env.LOCAL_STORAGE_DIR ?? "./data/uploads");
  }
  return instance;
}

/** テスト用 */
export function setStorage(s: Storage | undefined) {
  instance = s;
}

export const photoKeys = (id: string) => ({
  original: `photos/${id}/original.jpg`,
  filtered: `photos/${id}/filtered.jpg`,
  /** iPhone は mp4、ほかのブラウザは webm で録れることがある */
  video: (type: string) => `photos/${id}/video.${type.includes("mp4") ? "mp4" : "webm"}`,
});
