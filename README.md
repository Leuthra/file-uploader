# file-uploader

Send a file, get a short, unguessable link back. A small, typed upload API built with [Hono](https://hono.dev) and TypeScript.

**Live demo:** [uploader.romi.my.id](https://uploader.romi.my.id). The demo checks your upload and answers as a dry run. Nothing is stored and nothing can be deleted.

## Features

- **Checked uploads.** The extension, the declared type and the file's first bytes must agree. SVG and HTML are refused, so no upload can run scripts in a browser.
- **Private by default.** Files get random 128-bit names, original names are never stored, and every upload, list and delete needs a bearer token.
- **Safe serving.** Links send `X-Content-Type-Options: nosniff`. Images, video, audio and PDF open inline; everything else downloads.
- **Two storage drivers.** A folder on disk, or Firebase Storage.
- **No database.** The storage itself is the source of truth.

## API

| Method | Path | Auth | What it does |
| --- | --- | --- | --- |
| `POST` | `/api/upload` | token | Upload one file (multipart field `file`) |
| `GET` | `/api/files` | token | List files with size, type, time and link |
| `DELETE` | `/api/files/:name` | token | Delete a file |
| `GET` | `/f/:name` | public | Open or download a file |
| `GET` | `/api` | public | Mode, size limit, allowed types |

```bash
curl -X POST https://your-host/api/upload \
  -H "Authorization: Bearer $UPLOAD_TOKEN" \
  -F "file=@./photo.jpg"
```

```json
{
  "status": "ok",
  "stored": true,
  "data": {
    "name": "3f9a1c07d2e84b6f9a51c0e7b2d4f816.jpg",
    "originalName": "photo.jpg",
    "size": 41430,
    "type": "image/jpeg",
    "url": "https://your-host/f/3f9a1c07d2e84b6f9a51c0e7b2d4f816.jpg"
  }
}
```

Allowed types: jpg, png, gif, webp, pdf, mp4, mov, webm, mp3, zip, txt, docx, xlsx, pptx.

## Run it

```bash
git clone https://github.com/Leuthra/file-uploader
cd file-uploader
npm install
export UPLOAD_TOKEN=$(openssl rand -hex 24)
npm run dev        # http://localhost:3000
npm test
```

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `UPLOAD_TOKEN` | none | Bearer token for writes. Without it, uploads, lists and deletes are refused. |
| `STORAGE` | `local` | `local` or `firebase` |
| `UPLOAD_DIR` | `./uploads` | Folder for the local driver |
| `MAX_UPLOAD_MB` | `50` | Upload size cap |
| `PUBLIC_URL` | request origin | Base for returned links |
| `FIREBASE_SERVICE_ACCOUNT` | none | Service account JSON, raw or base64. Keep it out of git. |
| `FIREBASE_STORAGE_BUCKET` | none | e.g. `my-project.appspot.com` |
| `DEMO_MODE` | on for Vercel | `true` serves the read-only demo; `false` turns it off on Vercel |

The local driver needs a persistent disk, so use it on a VPS or in a container. On serverless hosts, use Firebase, and note that request bodies are capped (about 4.5 MB on Vercel).

## License

MIT
