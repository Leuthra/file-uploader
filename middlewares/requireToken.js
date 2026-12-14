const crypto = require("crypto");

/**
 * Only the owner may upload or list files. The token comes from the
 * UPLOAD_TOKEN environment variable; without it everything here is closed.
 * Send it as `Authorization: Bearer <token>`.
 */
function requireToken(req, res, next) {
  const expected = process.env.UPLOAD_TOKEN;
  if (!expected) {
    return res.status(503).json({ error: "Uploads are disabled." });
  }
  const header = req.get("authorization") || "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

module.exports = requireToken;
