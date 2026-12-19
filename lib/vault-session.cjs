const { createHmac, timingSafeEqual } = require("node:crypto");
const COOKIE = "__Host-ziyani_vault";
const TTL = 12 * 60 * 60;
function key() {
  const secret = process.env.VAULT_CONTRACT_KEY;
  return secret && /^[a-f0-9]{64}$/i.test(secret) ? Buffer.from(secret, "hex") : null;
}
function signature(exp) {
  const secret = key();
  const password = process.env.VAULT_LOGIN_PASSWORD;
  if (!secret || !password) return null;
  return createHmac("sha256", secret).update("vault-session-v1\n" + password + "\n" + exp).digest("hex");
}
function isAuthenticated(req) {
  const match = (req.headers.cookie || "").split(";").map(c => c.trim()).find(c => c.startsWith(COOKIE + "="));
  if (!match) return false;
  const value = match.slice(COOKIE.length + 1);
  const parts = value.split(".");
  if (parts.length !== 2 || !/^\d{1,12}$/.test(parts[0]) || !/^[a-f0-9]{64}$/.test(parts[1])) return false;
  const now = Math.floor(Date.now() / 1000), exp = Number(parts[0]);
  if (exp <= now || exp > now + TTL) return false;
  const expected = signature(parts[0]);
  return !!expected && timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(parts[1], "hex"));
}
function setSession(res) {
  const exp = String(Math.floor(Date.now() / 1000) + TTL);
  const sig = signature(exp);
  if (!sig) return false;
  res.setHeader("Set-Cookie", COOKIE + "=" + exp + "." + sig + "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" + TTL);
  return true;
}
module.exports = { key, isAuthenticated, setSession };
