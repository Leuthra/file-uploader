import { timingSafeEqual } from "node:crypto";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { ALLOWED, STORED_NAME, checkFile, storedName } from "./files.js";
import { sampleFiles } from "./fixtures.js";
import { storage } from "./storage/index.js";

/**
 * Demo mode stores nothing: uploads are validated and answered as a dry run,
 * the file list is a fixed sample and deletes are refused. It is on for
 * Vercel deployments unless DEMO_MODE=false, and off locally unless
 * DEMO_MODE=true.
 */
export const isDemo = () =>
  process.env.DEMO_MODE === "true" || (process.env.VERCEL === "1" && process.env.DEMO_MODE !== "false");

/** Upload size cap. Serverless platforms cap request bodies lower (Vercel: about 4.5 MB). */
const maxBytes = () => (isDemo() ? 4 : Number(process.env.MAX_UPLOAD_MB ?? 50)) * 1048576;

const INLINE = /^(image|video|audio)\/|^application\/pdf$/;

export const api = new Hono({ strict: false });

api.use("/api/*", cors({ origin: "*", allowHeaders: ["Authorization", "Content-Type"], allowMethods: ["GET", "POST", "DELETE"] }));

/** Requires `Authorization: Bearer <UPLOAD_TOKEN>`. Without a token configured, writes are closed. */
function authorized(c: Context): Response | null {
  const token = process.env.UPLOAD_TOKEN;
  if (!token) return c.json({ status: "error", message: "Uploads are closed: UPLOAD_TOKEN is not set on the server." }, 503);
  const given = c.req.header("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(given);
  const b = Buffer.from(token);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return c.json({ status: "error", message: "Missing or wrong token." }, 401);
  }
  return null;
}

const fileUrl = (c: Context, name: string) => `${process.env.PUBLIC_URL ?? new URL(c.req.url).origin}/f/${name}`;

api.get("/api", (c) =>
  c.json({
    name: "file-uploader",
    description: "Upload a file, get a short, unguessable link back.",
    demo: isDemo(),
    maxUploadMb: maxBytes() / 1048576,
    allowedTypes: Object.keys(ALLOWED),
    endpoints: ["POST /api/upload", "GET /api/files", "DELETE /api/files/:name", "GET /f/:name"],
  }),
);

api.post(
  "/api/upload",
  bodyLimit({
    maxSize: maxBytes() + 1048576,
    onError: (c) => c.json({ status: "error", message: `Files can be at most ${maxBytes() / 1048576} MB.` }, 413),
  }),
  async (c) => {
    if (!isDemo()) {
      const denied = authorized(c);
      if (denied) return denied;
    }

    const form = await c.req.parseBody().catch(() => null);
    const file = form?.file;
    if (!(file instanceof File)) {
      return c.json({ status: "error", message: 'Send the file as multipart form-data in a field named "file".' }, 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = checkFile(file.name, file.type, bytes.subarray(0, 16), bytes.length, maxBytes());
    if (!check.ok) return c.json({ status: "error", message: check.reason }, 415);

    const name = storedName(file.name);
    const data = { name, originalName: file.name, size: bytes.length, type: check.type, url: fileUrl(c, name) };

    if (isDemo()) {
      return c.json({
        status: "ok",
        demo: true,
        stored: false,
        message: "Demo mode: the file passed every check but was not stored. Self-host to keep uploads.",
        data,
      });
    }

    await (await storage()).put(name, bytes, check.type);
    return c.json({ status: "ok", demo: false, stored: true, data }, 201);
  },
);

api.get("/api/files", async (c) => {
  let files = sampleFiles;
  if (!isDemo()) {
    const denied = authorized(c);
    if (denied) return denied;
    files = await (await storage()).list();
  }
  const data = files.map((file) => ({ ...file, url: fileUrl(c, file.name) }));
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  return c.json({ status: "ok", demo: isDemo(), count: files.length, totalBytes, data });
});

api.delete("/api/files/:name", async (c) => {
  if (isDemo()) return c.json({ status: "error", demo: true, message: "Demo mode is read-only: nothing can be deleted." }, 403);
  const denied = authorized(c);
  if (denied) return denied;
  const name = c.req.param("name");
  if (!STORED_NAME.test(name)) return c.json({ status: "error", message: "Not a valid file name." }, 400);
  const removed = await (await storage()).remove(name);
  if (!removed) return c.json({ status: "error", message: "No such file." }, 404);
  return c.json({ status: "ok", message: `Deleted ${name}.` });
});

/** Public file links. Unknown or malformed names are a plain 404. */
api.get("/f/:name", async (c) => {
  const name = c.req.param("name");
  if (!STORED_NAME.test(name)) return c.json({ status: "error", message: "Not found." }, 404);

  if (isDemo()) {
    if (!sampleFiles.some((file) => file.name === name)) return c.json({ status: "error", message: "Not found." }, 404);
    return c.redirect(`/samples/${name}`, 302);
  }

  const file = await (await storage()).get(name);
  if (!file) return c.json({ status: "error", message: "Not found." }, 404);
  return c.body(file.body as Uint8Array<ArrayBuffer>, 200, {
    "Content-Type": file.type,
    "Content-Length": String(file.body.length),
    "Content-Disposition": INLINE.test(file.type) ? "inline" : `attachment; filename="${name}"`,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "public, max-age=31536000, immutable",
  });
});

api.notFound((c) => c.json({ status: "error", message: "Not found." }, 404));
