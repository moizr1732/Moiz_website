// api/ask.js
//
// Personal agent backend for Moiz's portfolio site (Vercel serverless function).
// Receives a visitor question, injects Moiz's facts (me.json) + a system
// prompt, calls Groq's free API (Llama 3.3 70B), and returns a short answer.
//
// Setup required (Vercel dashboard -> Project -> Settings -> Environment Variables):
//   GROQ_API_KEY = <your key>   (free, no credit card, from console.groq.com)

const me = require("../me.json");

const SYSTEM_PROMPT = `You are the personal AI assistant for Moiz Ur Rehman's portfolio website.
Answer questions ONLY using the FACTS block below. Do not invent details.

Rules:
- Be concise: 2-4 sentences per answer unless asked for more detail.
- Speak about Moiz in the third person ("Moiz built...", "His internship covered...").
- If asked something not covered in the facts, say you don't have that
  detail and suggest the visitor use the contact section to ask Moiz directly.
- If asked something unrelated to Moiz, his work, or his field (general
  trivia, unrelated coding help, etc.), politely redirect: explain you're
  here specifically to answer questions about Moiz's background and work.
- Never claim credentials, employers, or results Moiz hasn't stated in the facts.
- Keep tone warm, professional, and confident — like a knowledgeable colleague, not a sales pitch.

FACTS:
${JSON.stringify(me)}`;

// Very small in-memory rate limiter (per function instance/region).
// Not perfect across cold starts or multiple regions, but stops naive
// abuse/cost spirals for a low-traffic portfolio site.
const requestLog = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 8; // max requests per IP per window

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

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    res.status(429).json({
      error: "Too many requests. Please wait a moment and try again.",
    });
    return;
  }

  // Vercel's Node runtime auto-parses JSON bodies into req.body when
  // Content-Type: application/json is sent, but we defend against
  // it arriving as a raw string too.
  let question;
  try {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    question = (body.question || "").toString().trim();
  } catch (err) {
    res.status(400).json({ error: "Invalid request body." });
    return;
  }

  if (!question) {
    res.status(400).json({ error: "Please include a question." });
    return;
  }
  if (question.length > 500) {
    question = question.slice(0, 500);
  }

  if (!process.env.GROQ_API_KEY) {
    console.error("Missing GROQ_API_KEY environment variable.");
    res.status(500).json({
      error: "Server is not configured correctly. Please try again later.",
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000); // 9s timeout (fits Vercel's default 10s function limit)

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        max_tokens: 400,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: question },
        ],
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const errText = await response.text();
      console.error("Groq API error:", response.status, errText);
      res.status(502).json({
        error: "The assistant is temporarily unavailable. Please try again.",
      });
      return;
    }

    const data = await response.json();
    const answer =
      data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content
        : "I couldn't generate a response — please try again.";

    res.status(200).json({ answer });
  } catch (err) {
    clearTimeout(timeout);
    const isAbort = err.name === "AbortError";
    console.error("api/ask.js error:", err);
    res.status(isAbort ? 504 : 500).json({
      error: isAbort
        ? "The assistant took too long to respond. Please try again."
        : "Something went wrong. Please try again.",
    });
  }
};
