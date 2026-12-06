const recentRequests = new Map();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;
const ALLOWED_HOSTS = new Set([
  "karimmohammedkadry-alt.github.io",
  "protoflio-codex.vercel.app",
  "protoflio-codex-git-main-codex-7d26.vercel.app",
  "flora-fashion-hijab.vercel.app",
  "arkanrealestate.vercel.app",
  "roua-two.vercel.app",
  "doco-omega.vercel.app",
  "athar-eosin-tau.vercel.app"
]);
const ALLOWED_HOST = host => ALLOWED_HOSTS.has(host);

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || "";
  let host = "";
  try { host = new URL(origin).hostname; } catch {}
  if (req.method === "OPTIONS") {
    if (!ALLOWED_HOST(host)) return res.status(403).end();
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(204).end();
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!origin || !ALLOWED_HOST(host)) return res.status(403).json({ error: "Origin not allowed" });
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");

  const ip = String(req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  const now = Date.now();
  const previous = recentRequests.get(ip);
  if (previous && now - previous.started < WINDOW_MS && previous.count >= MAX_PER_WINDOW) {
    return res.status(429).json({ error: "Rate limit exceeded" });
  }
  if (!previous || now - previous.started >= WINDOW_MS) recentRequests.set(ip, { started: now, count: 1 });
  else previous.count += 1;
  if (recentRequests.size > 5000) {
    for (const [key, value] of recentRequests) if (now - value.started >= WINDOW_MS) recentRequests.delete(key);
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return res.status(202).json({ sent: false, configured: false });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const isProject = body.page === "project";
  const isTest = body.page === "test";
  const projectName = String(body.projectName || "").replace(/[<>]/g, "").slice(0, 70);
  const title = String(body.title || "CODEX Portfolio").replace(/[<>]/g, "").slice(0, 100);
  const message = isTest
    ? "CODEX · TEST NOTIFICATION\\nYour Telegram integration is connected.\\nTime: " + new Date().toISOString()
    : isProject
      ? "CODEX · PROJECT VISIT\\nProject: " + (projectName || "External project") + "\\nTime: " + new Date().toISOString()
      : "CODEX · NEW PORTFOLIO VISIT\\nPage: " + title + "\\nTime: " + new Date().toISOString();

  try {
    const response = await fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: message, disable_web_page_preview: true })
    });
    if (!response.ok) return res.status(502).json({ sent: false, error: "Telegram delivery failed" });
    return res.status(200).json({ sent: true });
  } catch {
    return res.status(502).json({ sent: false, error: "Notification service unavailable" });
  }
};
