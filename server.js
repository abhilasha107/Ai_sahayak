// Sahayak AI Tutor — server
// Serves the website from /public and forwards AI requests to Claude.
// The API key stays here on the server and is never sent to students' browsers.

require("dotenv").config();
const express = require("express");
const path = require("path");
const Anthropic = require("@anthropic-ai/sdk");

const PORT = process.env.PORT || 3000;
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
const QUICK_MODEL = process.env.CLAUDE_QUICK_MODEL || "claude-haiku-5-5";
const MAX_PER_MINUTE = Number(process.env.MAX_REQUESTS_PER_MINUTE || 20);

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("Missing ANTHROPIC_API_KEY. Copy .env.example to .env and add your key.");
  process.exit(1);
}

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
const app = express();
app.use(express.json({ limit: "15mb" })); // room for one or two photos
app.use(express.static(path.join(__dirname, "public")));

// Simple per-device limit so one student can't use up the school's credits
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > MAX_PER_MINUTE;
}

// Claude expects user/assistant turns to alternate, so merge repeats
function cleanMessages(messages, images) {
  const out = [];
  for (const m of messages || []) {
    if (!m || !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || !m.content.trim()) continue;
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content += "\n\n" + m.content;
    else out.push({ role: m.role, content: m.content });
  }
  while (out.length && out[0].role !== "user") out.shift();
  if (!out.length || out[out.length - 1].role !== "user") return null;

  // Attach photos to the newest user message
  const valid = (images || []).filter(i => i && /^image\/(jpeg|png|webp|gif)$/.test(i.media_type) && typeof i.data === "string").slice(0, 3);
  if (valid.length) {
    const last = out[out.length - 1];
    last.content = [
      ...valid.map(i => ({ type: "image", source: { type: "base64", media_type: i.media_type, data: i.data } })),
      { type: "text", text: last.content }
    ];
  }
  return out;
}

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.post("/api/ask", async (req, res) => {
  if (rateLimited(req.ip)) return res.status(429).json({ code: "rate_limited" });

  const messages = cleanMessages(req.body.messages, req.body.images);
  if (!messages) return res.status(400).json({ code: "invalid_request" });
  if (JSON.stringify(messages).length > 12_000_000) return res.status(413).json({ code: "prompt_too_large" });

  let started = false;
  const controller = new AbortController();
  res.on("close", () => { if (!res.writableFinished) controller.abort(); });

  try {
    const stream = client.messages.stream(
      { model: req.body.quick ? QUICK_MODEL : MODEL, max_tokens: 4096, messages },
      { signal: controller.signal }
    );
    stream.on("text", delta => {
      if (!started) { res.status(200).set({ "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" }); started = true; }
      res.write(delta);
    });
    const final = await stream.finalMessage();
    if (!started) return res.status(502).json({ code: "empty_completion" });
    if (final.stop_reason === "max_tokens") res.write("\u0000TRUNCATED");
    res.end();
  } catch (err) {
    if (controller.signal.aborted) return; // student pressed Stop
    console.error("Claude API error:", err.status || "", err.message);
    if (started) { res.write("\u0000ERROR"); return res.end(); }
    const code = err.status === 429 ? "rate_limited" : err.status === 400 ? "invalid_request" : "upstream_error";
    res.status(err.status === 429 ? 429 : 502).json({ code });
  }
});

app.listen(PORT, () => console.log(`Sahayak running at http://localhost:${PORT}`));
