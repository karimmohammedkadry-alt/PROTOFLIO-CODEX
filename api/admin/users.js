const admin = require("firebase-admin");

function getAdmin() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (!raw) throw new Error("Missing FIREBASE_SERVICE_ACCOUNT_JSON");
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
  }
  return admin;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const sdk = getAdmin();
    const ownerUid = process.env.CODEX_OWNER_UID;
    if (!ownerUid) return res.status(503).json({ error: "Owner UID is not configured in Vercel." });
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) return res.status(401).json({ error: "Sign in required." });
    const decoded = await sdk.auth().verifyIdToken(token, true);
    if (decoded.uid !== ownerUid) return res.status(403).json({ error: "Only the CODEX Owner can create accounts." });
    const authTime = Number(decoded.auth_time || 0);
    if (!authTime || Math.floor(Date.now() / 1000) - authTime > 10 * 60) return res.status(401).json({ error: "For security, sign in again before creating accounts." });
    const { email, password, role } = req.body || {};
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email." });
    if (typeof password !== "string" || password.length < 12 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) return res.status(400).json({ error: "Use 12+ characters with uppercase, lowercase, a number and a symbol." });
    if (!["editor", "admin"].includes(role)) return res.status(400).json({ error: "Invalid role." });
    const user = await sdk.auth().createUser({ email: email.trim(), password, emailVerified: false, disabled: false });
    await sdk.auth().setCustomUserClaims(user.uid, { codexRole: role });
    return res.status(201).json({ uid: user.uid, email: user.email, role });
  } catch (error) {
    const message = error && error.code === "auth/email-already-exists" ? "This email already has an account." : (error.message || "Account creation failed.");
    return res.status(500).json({ error: message });
  }
};
