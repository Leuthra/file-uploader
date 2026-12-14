// The docs page, served at "/" (CSS and JS come from public/assets via the CDN).
export const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>file-uploader · Upload a file, get a link back</title>
  <meta name="description" content="A small, typed file upload API. Files are checked by extension, type and content, stored under unguessable names, and served with safe headers." />
  <link rel="stylesheet" href="/assets/docs.css" />
  <style>:root { --accent: #a78bfa; } .binary { margin: 0; color: var(--muted); }</style>
</head>
<body>
  <main class="wrap">
    <header class="hero">
      <span class="badge">Live demo · nothing is stored</span>
      <h1>file-uploader</h1>
      <p class="tagline">Send a file, get a short, unguessable link back. A small, typed upload API that checks every file and keeps writes behind a token.</p>
      <div class="actions">
        <a class="btn primary" href="#endpoints-title">Try the API</a>
        <a class="btn" href="https://github.com/Leuthra/file-uploader">View on GitHub</a>
      </div>
    </header>

    <h2>features<span>.</span></h2>
    <div class="features">
      <div class="feature"><b>Checked uploads</b><p>Extension, declared type and the file's first bytes must agree. No SVG or HTML, so nothing can run scripts.</p></div>
      <div class="feature"><b>Private by default</b><p>Random 128-bit names, original names never stored, and every write needs a bearer token.</p></div>
      <div class="feature"><b>Two storage drivers</b><p>A folder on disk for a VPS, or Firebase Storage with the key in an environment variable.</p></div>
      <div class="feature"><b>Safe demo</b><p>This site validates your upload and answers as a dry run. Nothing is saved and nothing can be deleted.</p></div>
    </div>

    <h2 id="endpoints-title">endpoints<span>.</span></h2>
    <p class="lead">Pick any image, PDF or video under 4 MB and send it: you get the full response, but the file is not kept. The demo needs no token.</p>
    <div id="endpoints"></div>

    <h2>run it yourself<span>.</span></h2>
    <ol class="steps">
      <li>Clone and install: <code>git clone https://github.com/Leuthra/file-uploader && cd file-uploader && npm install</code></li>
      <li>Set a token: <code>export UPLOAD_TOKEN=$(openssl rand -hex 24)</code></li>
      <li>Start it: <code>npm run dev</code>. Files land in <code>./uploads</code>; set <code>STORAGE=firebase</code> to use Firebase Storage.</li>
    </ol>
    <p class="note">Without <code>UPLOAD_TOKEN</code> the server refuses every upload, list and delete. File links stay public for whoever has them.</p>

    <footer>
      <span>MIT licensed</span>
      <span>Built by <a href="https://romi.my.id">Romi Muharom</a></span>
    </footer>
  </main>
  <script>
    window.DOCS = {
      endpoints: [
        {
          method: "POST", path: "/api/upload", open: true,
          summary: "Upload a file",
          description: "Multipart form-data with one field named file. Returns the stored name and its public link. In this demo the upload is a dry run.",
          params: [
            { name: "file", in: "file", description: "jpg, png, gif, webp, pdf, mp4, mov, webm, mp3, zip, txt, docx, xlsx or pptx." },
            { name: "Authorization", in: "header", prefix: "Bearer ", example: "", description: "Your UPLOAD_TOKEN. Not needed in the demo." },
          ],
        },
        {
          method: "GET", path: "/api/files",
          summary: "List files",
          description: "Every stored file with size, type, upload time and link, plus the total size. The demo lists three sample files.",
          params: [{ name: "Authorization", in: "header", prefix: "Bearer ", example: "", description: "Your UPLOAD_TOKEN. Not needed in the demo." }],
        },
        {
          method: "GET", path: "/f/:name",
          summary: "Open a file",
          description: "The public link. Images, video, audio and PDF open in the browser; anything else downloads.",
          params: [{ name: "name", in: "path", example: "3f9a1c07d2e84b6f9a51c0e7b2d4f816.png", description: "Stored name: 32 hex characters and an extension." }],
        },
        {
          method: "DELETE", path: "/api/files/:name",
          summary: "Delete a file",
          description: "Removes a stored file. The demo is read-only and answers 403.",
          params: [
            { name: "name", in: "path", example: "8b2e5d14a7c94f03b6e1d9a2c5f70b3e.jpg", description: "Stored name of the file." },
            { name: "Authorization", in: "header", prefix: "Bearer ", example: "", description: "Your UPLOAD_TOKEN." },
          ],
        },
        {
          method: "GET", path: "/api",
          summary: "Service info",
          description: "Mode (demo or live), size limit, allowed types and endpoints.",
        },
      ],
    };
  </script>
  <script src="/assets/docs.js"></script>
</body>
</html>
`;
