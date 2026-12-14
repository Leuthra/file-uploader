import { typeOf } from "../files.js";
import type { Storage } from "./index.js";

/** The subset of a Cloud Storage bucket this driver uses (easy to fake in tests). */
export interface Bucket {
  file(name: string): {
    save(data: Uint8Array, options: { contentType: string; resumable: boolean }): Promise<unknown>;
    download(): Promise<[Uint8Array]>;
    exists(): Promise<[boolean]>;
    delete(): Promise<unknown>;
  };
  getFiles(): Promise<[{ name: string; metadata: { size?: string | number; timeCreated?: string; contentType?: string } }[]]>;
}

/**
 * Firebase Storage. Credentials come from FIREBASE_SERVICE_ACCOUNT (the JSON
 * key, raw or base64) and the bucket from FIREBASE_STORAGE_BUCKET. Never
 * commit the key file.
 */
export async function firebaseStorage(bucket?: Bucket): Promise<Storage> {
  bucket ??= await openBucket();
  const target = bucket;
  return {
    async put(name, data, type) {
      await target.file(name).save(data, { contentType: type, resumable: false });
    },
    async list() {
      const [files] = await target.getFiles();
      return files
        .map((file) => ({
          name: file.name,
          size: Number(file.metadata.size ?? 0),
          type: file.metadata.contentType ?? typeOf(file.name),
          uploadedAt: file.metadata.timeCreated ?? "",
        }))
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    },
    async get(name) {
      const file = target.file(name);
      const [exists] = await file.exists();
      if (!exists) return null;
      const [body] = await file.download();
      return { body, type: typeOf(name) };
    },
    async remove(name) {
      const file = target.file(name);
      const [exists] = await file.exists();
      if (!exists) return false;
      await file.delete();
      return true;
    },
  };
}

async function openBucket(): Promise<Bucket> {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET;
  if (!raw || !bucketName) throw new Error("Set FIREBASE_SERVICE_ACCOUNT and FIREBASE_STORAGE_BUCKET to use Firebase.");
  const json = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  const { cert, getApps, initializeApp } = await import("firebase-admin/app");
  const { getStorage } = await import("firebase-admin/storage");
  const app = getApps()[0] ?? initializeApp({ credential: cert(JSON.parse(json)), storageBucket: bucketName });
  return getStorage(app).bucket() as unknown as Bucket;
}
