import { openLocalDb } from "./localDb";

// Task 5 でサンプル写真の投入を実装する（今は空の仮実装）
export async function seedSamples(): Promise<void> {}

/** サンプルだけの状態に戻す */
export async function resetDemo(): Promise<void> {
  await (await openLocalDb()).clear();
  await seedSamples();
}
