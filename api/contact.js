// api/contact.js
//
// Contact form backend for Moiz's portfolio site (Vercel serverless function).
// Receives name/email/message from the contact form, validates it server-side,
// and sends it to Moiz's inbox via Resend's free-tier email API.
//
// Setup required (Vercel dashboard -> Project -> Settings -> Environment Variables):
//   RESEND_API_KEY   = <your Resend API key>      (secret)
//   CONTACT_TO_EMAIL = <the inbox that should receive messages>  (not secret)

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Same small in-memory rate limiter as api/ask.js — stops naive spam bursts
// on a low-traffic portfolio site without needing a database.
const requestLog = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 5; // max submissions per IP per window

function isRateLimited(ip) {
  const now = Date.now();
  const entry = requestLog.get(ip) || { count: 0, windowStart: now };

  if (now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    entry.count = 0;
    entry.windowStart = now;
  }

  entry.count += 1;
  requestLog.set(ip, entry);

  return entry.count > RATE_LIMIT_MAX;
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : "unknown";
}

// Very basic HTML-escaping so nothing in the message body can break out of
// the email's HTML structure.
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    res.status(429).json({
      error: "Too many submissions. Please wait a moment and try again.",
    });
    return;
  }

  // Vercel's Node runtime auto-parses JSON bodies into req.body when
  // Content-Type: application/json is sent, but we defend against it
  // arriving as a raw string too.
  let name, email, message;
  try {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    name = (body.name || "").toString().trim();
    email = (body.email || "").toString().trim();
    message = (body.message || "").toString().trim();
  } catch (err) {
    res.status(400).json({ error: "Invalid request body." });
    return;
  }

  // Server-side validation — never trust the frontend alone.
  if (!name || !email || !message) {
    res.status(400).json({ error: "Please fill in your name, email, and message." });
    return;
  }
  if (!EMAIL_REGEX.test(email)) {
    res.status(400).json({ error: "Please enter a valid email address." });
    return;
  }
  if (name.length > 100) name = name.slice(0, 100);
  if (message.length > 2000) message = message.slice(0, 2000);
  if (message.length < 5) {
    res.status(400).json({ error: "Please write a slightly longer message." });
    return;
  }

  if (!process.env.RESEND_API_KEY || !process.env.CONTACT_TO_EMAIL) {
    console.error("Missing RESEND_API_KEY or CONTACT_TO_EMAIL environment variable.");
    res.status(500).json({
      error: "Server is not configured correctly. Please try again later.",
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000); // 9s timeout (fits Vercel's default 10s function limit)

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        // Resend's shared sandbox sender — no domain/DNS setup required.
        from: "Portfolio Contact Form <onboarding@resend.dev>",
        to: [process.env.CONTACT_TO_EMAIL],
        // Visitor's address goes in reply-to (never in "from" — that would
        // break email authentication), so you can hit Reply and answer them directly.
        reply_to: email,
        subject: `New portfolio message from ${name}`,
        text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
        html: `<p><strong>Name:</strong> ${escapeHtml(name)}</p>
<p><strong>Email:</strong> ${escapeHtml(email)}</p>
<p><strong>Message:</strong></p>
<p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const errText = await response.text();
      console.error("Resend API error:", response.status, errText);
      res.status(502).json({
        error: "The message service is temporarily unavailable. Please try again.",
      });
      return;
    }

    res.status(200).json({ success: true });
  } catch (err) {
    clearTimeout(timeout);
    const isAbort = err.name === "AbortError";
    console.error("api/contact.js error:", err);
    res.status(isAbort ? 504 : 500).json({
      error: isAbort
        ? "The request took too long. Please try again."
        : "Something went wrong. Please try again.",
    });
  }
};
