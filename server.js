const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

const MAX_HISTORY = 50;
const RATE_LIMIT_MS = 1000;

let messages = [];
const rateLimits = {};

function timestamp() {
  return Date.now();
}

function rateCheck(player) {
  const now = timestamp();
  if (rateLimits[player] && now - rateLimits[player] < RATE_LIMIT_MS) {
    return false;
  }
  rateLimits[player] = now;
  return true;
}

// POST /send — player sends a message
app.post("/send", (req, res) => {
  const { player, text } = req.body;

  if (!player || !text) {
    return res.status(400).json({ error: "Missing player or text" });
  }

  const cleanPlayer = String(player).slice(0, 32).trim();
  const cleanText = String(text).slice(0, 200).trim();

  if (!cleanPlayer || !cleanText) {
    return res.status(400).json({ error: "Empty player or text" });
  }

  if (!rateCheck(cleanPlayer)) {
    return res.status(429).json({ error: "Slow down" });
  }

  const msg = {
    id: timestamp() + Math.random().toString(36).slice(2, 6),
    player: cleanPlayer,
    text: cleanText,
    ts: timestamp(),
  };

  messages.push(msg);
  if (messages.length > MAX_HISTORY) {
    messages = messages.slice(messages.length - MAX_HISTORY);
  }

  return res.json({ ok: true });
});

// GET /poll?since=timestamp — fetch messages newer than ts
app.get("/poll", (req, res) => {
  const since = parseInt(req.query.since) || 0;
  const fresh = messages.filter((m) => m.ts > since);
  return res.json({ messages: fresh, serverTime: timestamp() });
});

// GET /history — last 50 messages on join
app.get("/history", (req, res) => {
  return res.json({ messages, serverTime: timestamp() });
});

// GET /health — Railway health check
app.get("/health", (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`WindroseChat relay running on ${PORT}`));
