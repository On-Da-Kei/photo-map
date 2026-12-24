/** 選んだ写真を1枚ずつ消す。途中で失敗しても残りは続け、消えたものと失敗の数を返す */
export async function removeMany(ids: string[], remove: (id: string) => Promise<boolean>) {
  const removed: string[] = [];
  let failed = 0;
  for (const id of ids) {
    const ok = await remove(id).catch(() => false);
    if (ok) removed.push(id);
    else failed++;
  }
  return { removed, failed };
}
