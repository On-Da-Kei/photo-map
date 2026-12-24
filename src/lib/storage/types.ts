export interface Storage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<{ body: Buffer; contentType: string } | null>;
  /** ないキーを消してもエラーにしない */
  delete(key: string): Promise<void>;
}

const KEY_RE = /^[a-zA-Z0-9][a-zA-Z0-9/_.-]*$/;
export function assertSafeKey(key: string) {
  if (!KEY_RE.test(key) || key.includes("..")) throw new Error(`不正なキー: ${key}`);
}
