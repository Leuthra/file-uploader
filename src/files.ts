import { randomBytes } from "node:crypto";

/** What may be uploaded: extension → MIME type. No SVG or HTML, which could run scripts. */
export const ALLOWED: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  pdf: "application/pdf",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mp3: "audio/mpeg",
  zip: "application/zip",
  txt: "text/plain",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

/** A stored name: 32 hex characters plus the extension, e.g. `3f9a…f816.png`. */
export const STORED_NAME = /^[a-f0-9]{32}\.[a-z0-9]{2,5}$/;

export const extensionOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

export const typeOf = (name: string) => ALLOWED[extensionOf(name)] ?? "application/octet-stream";

/** An unguessable name, so a file link is only known to whoever was given it. */
export const storedName = (original: string) => `${randomBytes(16).toString("hex")}.${extensionOf(original)}`;

/** File signatures ("magic bytes") for the types that have one. */
const SIGNATURES: Record<string, (b: Uint8Array) => boolean> = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  "image/gif": (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46,
  "image/webp": (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP",
  "application/pdf": (b) => ascii(b, 0, 5) === "%PDF-",
  "video/mp4": (b) => ascii(b, 4, 8) === "ftyp",
  "video/quicktime": (b) => ascii(b, 4, 8) === "ftyp" || ascii(b, 4, 8) === "moov",
  "application/zip": isZip,
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": isZip,
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": isZip,
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": isZip,
};

function ascii(bytes: Uint8Array, from: number, to: number) {
  return String.fromCharCode(...bytes.subarray(from, to));
}

function isZip(b: Uint8Array) {
  return b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
}

export type Check = { ok: true; type: string } | { ok: false; reason: string };

/** Accepts a file only if its extension, declared type and first bytes agree. */
export function checkFile(name: string, declared: string, head: Uint8Array, size: number, maxBytes: number): Check {
  const type = ALLOWED[extensionOf(name)];
  if (!type) return { ok: false, reason: `".${extensionOf(name)}" files are not allowed.` };
  if (size === 0) return { ok: false, reason: "The file is empty." };
  if (size > maxBytes) return { ok: false, reason: `Files can be at most ${Math.floor(maxBytes / 1048576)} MB.` };
  if (declared && declared !== "application/octet-stream" && declared !== type) {
    return { ok: false, reason: `The file says it is ${declared}, but .${extensionOf(name)} files must be ${type}.` };
  }
  const signature = SIGNATURES[type];
  if (signature && !signature(head)) return { ok: false, reason: "The file's contents do not match its type." };
  return { ok: true, type };
}
