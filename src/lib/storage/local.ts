import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { assertSafeKey, type Storage } from "./types";

/** ローカルディスク保存。contentType は隣の .meta.json に持つ */
export class LocalStorage implements Storage {
  constructor(private root: string) {}

  async put(key: string, body: Buffer, contentType: string) {
    assertSafeKey(key);
    const path = join(this.root, key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
    await writeFile(`${path}.meta.json`, JSON.stringify({ contentType }));
  }

  async delete(key: string) {
    assertSafeKey(key);
    const path = join(this.root, key);
    await Promise.all([rm(path, { force: true }), rm(`${path}.meta.json`, { force: true })]);
  }

  async get(key: string) {
    assertSafeKey(key);
    const path = join(this.root, key);
    try {
      const [body, meta] = await Promise.all([readFile(path), readFile(`${path}.meta.json`, "utf8")]);
      return { body, contentType: JSON.parse(meta).contentType as string };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }
}
