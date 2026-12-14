/** A stored file as listed by a storage driver. */
export interface StoredFile {
  name: string;
  size: number;
  type: string;
  uploadedAt: string;
}

/** Where files live. Every driver stores by the generated name only. */
export interface Storage {
  put(name: string, data: Uint8Array, type: string): Promise<void>;
  list(): Promise<StoredFile[]>;
  /** The file's bytes, or null when there is no such file. */
  get(name: string): Promise<{ body: Uint8Array; type: string } | null>;
  /** True when a file was removed. */
  remove(name: string): Promise<boolean>;
}

let cached: Promise<Storage> | undefined;

/** The driver picked by STORAGE: `local` (default) or `firebase`. */
export function storage(): Promise<Storage> {
  cached ??= (async () => {
    if (process.env.STORAGE === "firebase") {
      const { firebaseStorage } = await import("./firebase.js");
      return firebaseStorage();
    }
    const { localStorage } = await import("./local.js");
    return localStorage(process.env.UPLOAD_DIR ?? "uploads");
  })();
  return cached;
}
