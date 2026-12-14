// Local server: the app plus static assets from public/ (Vercel serves public/ itself).
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import app from "./index.js";

const port = Number(process.env.PORT ?? 3000);
const server = new Hono();
server.use("/assets/*", serveStatic({ root: "./public" }));
server.use("/samples/*", serveStatic({ root: "./public" }));
server.route("/", app);

serve({ fetch: server.fetch, port }, () => console.log(`file-uploader on http://localhost:${port}`));
