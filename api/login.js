const { createHash, timingSafeEqual } = require("node:crypto");

const { isAuthenticated, setSession } = require("../lib/vault-session.cjs");

const digest = (value) => createHash("sha256").update(value).digest();

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    const ok = isAuthenticated(req);
    return res.status(ok ? 200 : 401).json({ ok });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false });
  }
  const expected = process.env.VAULT_LOGIN_PASSWORD;
  if (!expected) return res.status(503).json({ ok: false });
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { return res.status(400).json({ ok: false }); }
  }
  const { name, password } = body || {};
  if (typeof name !== "string" || typeof password !== "string" || password.length > 1024) {
    return res.status(400).json({ ok: false });
  }
  const matches = timingSafeEqual(digest(password), digest(expected));
  if (name !== "Jocelyn" || !matches) return res.status(401).json({ ok: false });
  if (!setSession(res)) return res.status(503).json({ ok: false });
  return res.status(200).json({ ok: true });
};

