/**
 * デモ版で消したサンプル写真の id。開き直したときに入れ直さないために覚えておく。
 * localStorage が使えない環境（Cookie ブロックなど）では覚えられないだけで、エラーにはしない
 */
const KEY = "heisei-demo-deleted-samples";

export function deletedSamples(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function markSampleDeleted(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...deletedSamples(), id])]));
  } catch {
    // 覚えられなくても、消すこと自体はできている
  }
}

export function clearDeletedSamples() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 同上
  }
}
