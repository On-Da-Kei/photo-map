const KEY = "demo-intro-seen";

// Cookie をブロックしたブラウザなどでは localStorage に触るだけで例外になる。
// 案内を毎回出すだけで済むので、例外は握りつぶして先へ進む（保存できるかは IndexedDB 側で判定する）

export function hasSeenIntro(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function markIntroSeen(): void {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // 保存できなくても、デモ自体は続けられる
  }
}

/** デモの「ログアウト」：次に開いたときも案内から始める（写真は残す） */
export function clearIntroSeen(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 消せなくても、案内画面には戻る
  }
}
