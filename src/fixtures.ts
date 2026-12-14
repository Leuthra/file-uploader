import type { StoredFile } from "./storage/index.js";

/** Files the demo lists; they live in public/samples. */
export const sampleFiles: StoredFile[] = [
  { name: "3f9a1c07d2e84b6f9a51c0e7b2d4f816.png", size: 375688, type: "image/png", uploadedAt: "2026-12-12T09:24:11.000Z" },
  { name: "8b2e5d14a7c94f03b6e1d9a2c5f70b3e.jpg", size: 41430, type: "image/jpeg", uploadedAt: "2026-12-10T15:02:47.000Z" },
  { name: "c71d0e9b3a5f4286a1e4b7d02f9c6a58.pdf", size: 17213, type: "application/pdf", uploadedAt: "2026-12-08T11:40:05.000Z" },
];
