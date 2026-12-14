import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { checkFile } from "../src/files.js";
import { firebaseStorage, type Bucket } from "../src/storage/firebase.js";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const upload = (bytes: Uint8Array, name: string, type: string) => {
  const form = new FormData();
  form.append("file", new File([bytes], name, { type }));
  return form;
};

let dir: string;
const { default: app } = await import("../src/index.js");

describe("file checks", () => {
  test("accepts a real PNG", () => assert.deepEqual(checkFile("a.png", "image/png", PNG, 12, 100), { ok: true, type: "image/png" }));
  test("rejects SVG and HTML", () => {
    assert.equal(checkFile("a.svg", "image/svg+xml", PNG, 12, 100).ok, false);
    assert.equal(checkFile("a.html", "text/html", PNG, 12, 100).ok, false);
  });
  test("rejects a renamed file", () => assert.equal(checkFile("a.pdf", "application/pdf", PNG, 12, 100).ok, false));
  test("rejects a mismatched declared type", () => assert.equal(checkFile("a.png", "image/jpeg", PNG, 12, 100).ok, false));
  test("rejects oversize files", () => assert.equal(checkFile("a.png", "image/png", PNG, 101, 100).ok, false));
});

describe("demo mode", () => {
  before(() => { process.env.DEMO_MODE = "true"; });
  after(() => { delete process.env.DEMO_MODE; });

  test("upload is a dry run", async () => {
    const res = await app.request("/api/upload", { method: "POST", body: upload(PNG, "photo.png", "image/png") });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.stored, false);
    assert.match(json.data.name, /^[a-f0-9]{32}\.png$/);
  });
  test("lists the samples without a token", async () => {
    const json = await (await app.request("/api/files")).json();
    assert.equal(json.count, 3);
  });
  test("delete is refused", async () => {
    const res = await app.request("/api/files/8b2e5d14a7c94f03b6e1d9a2c5f70b3e.jpg", { method: "DELETE" });
    assert.equal(res.status, 403);
  });
  test("sample links redirect to the static file", async () => {
    const res = await app.request("/f/3f9a1c07d2e84b6f9a51c0e7b2d4f816.png");
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("location"), "/samples/3f9a1c07d2e84b6f9a51c0e7b2d4f816.png");
  });
});

describe("live mode with local storage", () => {
  before(async () => {
    dir = await mkdtemp(join(tmpdir(), "uploader-"));
    process.env.UPLOAD_DIR = dir;
    process.env.UPLOAD_TOKEN = "secret-token";
  });
  after(async () => {
    delete process.env.UPLOAD_TOKEN;
    await rm(dir, { recursive: true, force: true });
  });
  const auth = { Authorization: "Bearer secret-token" };

  test("writes need the token", async () => {
    assert.equal((await app.request("/api/files")).status, 401);
    const res = await app.request("/api/upload", { method: "POST", body: upload(PNG, "a.png", "image/png"), headers: { Authorization: "Bearer nope" } });
    assert.equal(res.status, 401);
  });

  test("upload, list, fetch and delete", async () => {
    const res = await app.request("/api/upload", { method: "POST", body: upload(PNG, "a.png", "image/png"), headers: auth });
    assert.equal(res.status, 201);
    const { data } = await res.json();

    const list = await (await app.request("/api/files", { headers: auth })).json();
    assert.equal(list.count, 1);
    assert.equal(list.totalBytes, PNG.length);

    const file = await app.request(`/f/${data.name}`);
    assert.equal(file.status, 200);
    assert.equal(file.headers.get("content-type"), "image/png");
    assert.equal(file.headers.get("x-content-type-options"), "nosniff");
    assert.deepEqual(new Uint8Array(await file.arrayBuffer()), PNG);

    assert.equal((await app.request(`/api/files/${data.name}`, { method: "DELETE", headers: auth })).status, 200);
    assert.equal((await app.request(`/f/${data.name}`)).status, 404);
  });

  test("rejects a file whose content lies about its type", async () => {
    const res = await app.request("/api/upload", { method: "POST", body: upload(PNG, "doc.pdf", "application/pdf"), headers: auth });
    assert.equal(res.status, 415);
  });

  test("path tricks are not valid names", async () => {
    assert.equal((await app.request("/f/..%2F..%2Fetc%2Fpasswd")).status, 404);
  });
});

test("closed when no token is configured", async () => {
  delete process.env.UPLOAD_TOKEN;
  assert.equal((await app.request("/api/files")).status, 503);
});

test("firebase driver against a fake bucket", async () => {
  const objects = new Map<string, { data: Uint8Array; type: string }>();
  const bucket: Bucket = {
    file: (name) => ({
      save: async (data, options) => void objects.set(name, { data, type: options.contentType }),
      download: async () => [objects.get(name)!.data],
      exists: async () => [objects.has(name)],
      delete: async () => void objects.delete(name),
    }),
    getFiles: async () => [[...objects].map(([name, o]) => ({ name, metadata: { size: String(o.data.length), contentType: o.type, timeCreated: "2026-01-01T00:00:00Z" } }))],
  };
  const store = await firebaseStorage(bucket);
  await store.put("a".repeat(32) + ".png", PNG, "image/png");
  assert.equal((await store.list())[0].size, PNG.length);
  assert.deepEqual((await store.get("a".repeat(32) + ".png"))?.body, PNG);
  assert.equal(await store.remove("a".repeat(32) + ".png"), true);
  assert.equal(await store.get("a".repeat(32) + ".png"), null);
});
