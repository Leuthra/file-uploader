import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { STORED_NAME, typeOf } from "../files.js";
import type { Storage } from "./index.js";

/** Files in a folder on disk. Fine for a VPS or a container, not for serverless. */
export async function localStorage(dir: string): Promise<Storage> {
  await mkdir(dir, { recursive: true });
  return {
    async put(name, data) {
      await writeFile(join(dir, name), data, { flag: "wx" });
    },
    async list() {
      const names = (await readdir(dir)).filter((name) => STORED_NAME.test(name));
      const files = await Promise.all(
        names.map(async (name) => {
          const info = await stat(join(dir, name));
          return { name, size: info.size, type: typeOf(name), uploadedAt: info.mtime.toISOString() };
        }),
      );
      return files.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    },
    async get(name) {
      try {
        return { body: new Uint8Array(await readFile(join(dir, name))), type: typeOf(name) };
      } catch {
        return null;
      }
    },
    async remove(name) {
      try {
        await rm(join(dir, name));
        return true;
      } catch {
        return false;
      }
    },
  };
}
