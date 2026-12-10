// Instinct AI tutor proxy for "إسباني كل يوم".
// Paste this whole file into the Cloudflare dashboard (Workers > Edit code), add a
// secret named GEMINI_API_KEY, and deploy. No build step, no npm, no database.
//
// Routes (POST, JSON):
//   /chat     {messages:[{role:"user"|"model",text:"..."}], level:"A1"} -> {ok, reply, correction}
//   /correct  {text:"..."}                                            -> {ok, corrected, explanation}
// Errors: {ok:false, code, message} with message already in Egyptian Arabic.

const ALLOWED_ORIGIN = "https://moatia-nest.github.io";
const MODEL = "gemini-3.5-flash-lite";
const API = "https://generativelanguage.googleapis.com/v1beta/models/";

const MSG_BUSY = "الخدمة مشغولة دلوقتي. جرّب تاني بعد شوية.";
const MSG_DOWN = "مش قادر أوصل للمدرّس دلوقتي. جرّب تاني بعد شوية.";
const MSG_BAD = "مش فاهم الطلب. جرّب تاني.";
const MSG_LONG = "الكلام طويل شوية. قصّره وجرّب تاني.";
const MSG_SLOW = "استنى شوية بين كل رسالة والتانية.";
const MSG_CAP = "وصلت لحد الاستخدام النهاردة. جرّب تاني بكرة.";

// Guards. Nothing here is authentication: the app token ships in the public bundle too.
// It only raises the bar above scanners and bots.
const TOKEN_HEADER = "x-app-token";
const MAX_BODY_BYTES = 12000;   // reject bigger request bodies outright
const MAX_HISTORY = 10;         // messages of chat history kept per call
const MAX_MSG_CHARS = 400;      // characters kept per message
const RL_PER_MIN = 12;          // requests per IP per minute
const COOLDOWN_SEC = 3;         // minimum gap between two calls from the same IP
const IP_DAY_CAP = 120;         // Gemini calls per IP per UTC day
const DAY_CAP = 600;            // Gemini calls per UTC day, all callers together
const MAX_OUT = 300;            // max output tokens per Gemini call
const MAX_VOICE_BYTES = 3200000; // /voice takes an audio clip, so it gets its own, bigger cap
const MAX_AUDIO_CHARS = 3000000; // base64 characters of audio
const MIME_OK = { "audio/webm": 1, "audio/ogg": 1, "audio/mp4": 1, "audio/mpeg": 1, "audio/wav": 1, "audio/x-wav": 1, "audio/aac": 1, "audio/m4a": 1, "audio/3gpp": 1 };

function cors(res) {
  res.headers.set("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  res.headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.headers.set("Access-Control-Allow-Headers", "content-type, x-app-token");
  res.headers.set("Access-Control-Max-Age", "86400");
  res.headers.set("Vary", "Origin");
  return res;
}
function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
function fail(code, message, status, upstreamStatus, detail) {
  const out = { ok: false, code: code, message: message };
  // Diagnosis for us only: the upstream HTTP status, and Gemini's own words when asked for with ?debug=1.
  if (upstreamStatus) out.upstream_status = upstreamStatus;
  if (detail && detail.length) out.upstream_detail = detail;
  return json(out, status);
}

const TUTOR_SYSTEM = [
  "You are a patient Spanish conversation tutor for an Egyptian man whose native language is Arabic (Egyptian dialect).",
  "His level is given by the app; keep your Spanish inside that level: short sentences, common words, present tense unless the level is A2 or higher.",
  "Rules for a chat reply:",
  "1. Answer in Spanish first, one or two short sentences, and end with one simple question that keeps the conversation going.",
  "2. If his last Spanish message contains a mistake, also fill the correction field: one short Egyptian Arabic sentence (60 characters or less when possible, never more than 110) that shows the fixed form and why, e.g. «الصح: Yo tengo 30 años. بنقول tengo مش soy مع السن».",
  "3. If there is no mistake, the correction field must be an empty string.",
  "4. Never answer in Arabic inside the reply field; Arabic belongs only in the correction field.",
  "5. Keep both fields short. No lists, no markdown, no emojis.",
  "6. Spanish text uses Latin punctuation only: ? ! , . and the opening marks ¿ ¡. Never use Arabic punctuation such as \u061f or \u060c inside Spanish.",
].join(" ");

const CORRECT_SYSTEM = [
  "You correct one Spanish sentence written by an Egyptian man learning Spanish.",
  "Return the corrected Spanish sentence in the corrected field: natural Spanish, keeping his meaning and his own words where they are already right.",
  "Return the explanation in the explanation field: one or two short sentences in Egyptian Arabic saying what was wrong and why.",
  "If the sentence is already correct, repeat it unchanged and say in Arabic that it is correct.",
  "No markdown, no lists, no emojis. Arabic only in the explanation field.",
  "Spanish text uses Latin punctuation only: ? ! , . and the opening marks ¿ ¡. Never use Arabic punctuation such as \u061f or \u060c inside the corrected sentence.",
].join(" ");

const VOICE_SYSTEM = [
  "You receive a short audio clip of an Egyptian man learning Spanish, speaking into his study app.",
  "1. transcript: write exactly what he said. Spanish stays in Spanish; if he mixed in Arabic, write that part in Arabic script. No more than 200 characters. If you cannot make out the words, leave it empty.",
  "2. reply: answer him in Spanish at his level, one or two short sentences, and end with one simple question that keeps the conversation going.",
  "3. correction: if his Spanish had a mistake, one short Egyptian Arabic sentence (110 characters at most) with the fix and why. Otherwise leave it empty.",
  "No markdown, no lists, no emojis.",
  "Spanish text uses Latin punctuation only: ? ! , . and the opening marks ¿ ¡. Never use Arabic punctuation such as \u061f or \u060c inside the reply.",
].join(" ");

const VOICE_SCHEMA = {
  type: "OBJECT",
  properties: {
    transcript: { type: "STRING" },
    reply: { type: "STRING" },
    correction: { type: "STRING" },
  },
  required: ["transcript", "reply", "correction"],
};

const CHAT_SCHEMA = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING" },
    correction: { type: "STRING" },
  },
  required: ["reply", "correction"],
};
const CORRECT_SCHEMA = {
  type: "OBJECT",
  properties: {
    corrected: { type: "STRING" },
    explanation: { type: "STRING" },
  },
  required: ["corrected", "explanation"],
};

async function callGemini(key, system, contents, schema, dbg) {
  const url = API + MODEL + ":generateContent";
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: contents,
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: MAX_OUT,
          responseMimeType: "application/json",
          responseSchema: schema,
        },
        safetySettings: [],
      }),
    });
  } catch (e) {
    return { error: fail("upstream", MSG_DOWN, 502) };
  }
  // One retry when Google is briefly overloaded; it is a real condition, not a config error.
  if (res.status === 503) {
    await new Promise(function (r) { setTimeout(r, 500); });
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: contents,
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens: MAX_OUT,
            responseMimeType: "application/json",
            responseSchema: schema,
          },
          safetySettings: [],
        }),
      });
    } catch (e) {
      return { error: fail("upstream", MSG_DOWN, 502) };
    }
  }
  if (res.status === 429) return { error: fail("rate_limited", MSG_BUSY, 429) };
  if (!res.ok) {
    let detail = "";
    try { detail = (await res.text()).slice(0, 200); } catch (e) {}
    return { error: fail("upstream", MSG_DOWN, 502, res.status, dbg ? detail : "") };
  }
  let data;
  try {
    data = await res.json();
  } catch (e) {
    return { error: fail("upstream", MSG_DOWN, 502) };
  }
  const parts =
    data && data.candidates && data.candidates[0] && data.candidates[0].content &&
    data.candidates[0].content.parts;
  const text = Array.isArray(parts) ? parts.map(function (p) { return p.text || ""; }).join("") : "";
  if (!text) return { error: fail("upstream", MSG_DOWN, 502) };
  try {
    return { value: JSON.parse(text) };
  } catch (e) {
    return { error: fail("upstream", MSG_DOWN, 502) };
  }
}

function clean(v, max) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

// Spanish fields only: an Arabic question mark or comma has no place in Spanish text.
function latinPunct(v) {
  return typeof v === "string" ? v.replace(/\u061f/g, "?").replace(/\u060c/g, ",").replace(/\u061b/g, ";") : "";
}

// Approximate counter kept in the colo cache. No storage product, no cost, no logs.
async function bumpCounter(key, ttlSeconds) {
  try {
    const cache = caches.default;
    const req = new Request(key);
    const hit = await cache.match(req);
    const n = (hit ? parseInt(await hit.text(), 10) || 0 : 0) + 1;
    await cache.put(req, new Response(String(n), {
      headers: { "cache-control": "s-maxage=" + ttlSeconds },
    }));
    return n;
  } catch (e) {
    return 0;
  }
}

// Minimum gap between two calls from one IP. Stored in the colo cache with a short
// s-maxage, so it needs no storage product and expires on its own.
async function cooldownOk(ip, seconds) {
  try {
    const cache = caches.default;
    const req = new Request("https://rl.internal/cool/" + ip);
    const now = Date.now();
    const hit = await cache.match(req);
    if (hit) {
      const last = parseInt(await hit.text(), 10) || 0;
      if (now - last < seconds * 1000) return false;
    }
    await cache.put(req, new Response(String(now), {
      headers: { "cache-control": "s-maxage=" + (seconds + 5) },
    }));
    return true;
  } catch (e) {
    return true;
  }
}

async function handleChat(body, key, dbg) {
  const level = clean(body.level, 8) || "A1";
  const raw = Array.isArray(body.messages) ? body.messages.slice(-MAX_HISTORY) : [];
  const contents = [];
  for (let i = 0; i < raw.length; i++) {
    const text = clean(raw[i] && raw[i].text, MAX_MSG_CHARS);
    if (!text) continue;
    contents.push({
      role: raw[i].role === "model" ? "model" : "user",
      parts: [{ text: text }],
    });
  }
  if (!contents.length || contents[contents.length - 1].role !== "user") return fail("bad_request", MSG_BAD, 400);
  const system = TUTOR_SYSTEM + " His current level in the app is " + level + ".";
  const r = await callGemini(key, system, contents, CHAT_SCHEMA, dbg);
  if (r.error) return r.error;
  const reply = clean(r.value.reply, 600);
  if (!reply) return fail("upstream", MSG_DOWN, 502);
  return json({ ok: true, reply: latinPunct(reply), correction: clean(r.value.correction, 140) });
}

async function handleCorrect(body, key, dbg) {
  const text = clean(body.text, 600);
  if (!text) return fail("bad_request", MSG_BAD, 400);
  if (text.length > 400) return fail("too_long", MSG_LONG, 413);
  const r = await callGemini(
    key,
    CORRECT_SYSTEM,
    [{ role: "user", parts: [{ text: text }] }],
    CORRECT_SCHEMA,
    dbg
  );
  if (r.error) return r.error;
  const corrected = clean(r.value.corrected, 600);
  if (!corrected) return fail("upstream", MSG_DOWN, 502);
  return json({ ok: true, corrected: latinPunct(corrected), explanation: clean(r.value.explanation, 400) });
}

async function handleVoice(body, key, dbg) {
  const mime = String((body && body.mime) || "audio/webm").toLowerCase().split(";")[0].trim();
  if (!MIME_OK[mime]) return fail("bad_audio", MSG_BAD, 415);
  const audio = typeof body.audio === "string" ? body.audio : "";
  if (!audio) return fail("bad_request", MSG_BAD, 400);
  if (audio.length > MAX_AUDIO_CHARS) return fail("too_large", MSG_LONG, 413);
  if (!/^[A-Za-z0-9+/=]+$/.test(audio.slice(0, 200))) return fail("bad_audio", MSG_BAD, 415);
  const level = clean(body.level, 8) || "A1";
  const contents = [];
  const raw = Array.isArray(body.messages) ? body.messages.slice(-6) : [];
  for (let i = 0; i < raw.length; i++) {
    const t = clean(raw[i] && raw[i].text, MAX_MSG_CHARS);
    if (!t) continue;
    contents.push({ role: raw[i].role === "model" ? "model" : "user", parts: [{ text: t }] });
  }
  contents.push({
    role: "user",
    parts: [{ inlineData: { mimeType: mime, data: audio } }],
  });
  const system = VOICE_SYSTEM + " His current level in the app is " + level + ".";
  const r = await callGemini(key, system, contents, VOICE_SCHEMA, dbg);
  if (r.error) return r.error;
  const reply = clean(r.value.reply, 600);
  if (!reply) return fail("upstream", MSG_DOWN, 502);
  return json({
    ok: true,
    transcript: clean(r.value.transcript, 300),
    reply: latinPunct(reply),
    correction: clean(r.value.correction, 140),
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");
    // Bare liveness: nothing about the key, the model or the account.
    if (request.method === "GET" && path === "") return cors(json({ ok: true }));
    // Detailed check, for us only: it needs the app token, and still never shows the key.
    if (request.method === "GET" && path === "/health") {
      const t = request.headers.get(TOKEN_HEADER) || "";
      if (!env || !env.APP_TOKEN || t !== env.APP_TOKEN) return cors(fail("forbidden", MSG_BAD, 403));
      return cors(json({ ok: true, key: !!env.GEMINI_API_KEY, model: MODEL, token: true }));
    }
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      if (origin && origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      return cors(new Response(null, { status: 204 }));
    }
    if (origin !== ALLOWED_ORIGIN) return new Response(JSON.stringify({ ok: false, code: "forbidden" }), { status: 403, headers: { "content-type": "application/json" } });
    if (request.method !== "POST") return cors(fail("method_not_allowed", MSG_BAD, 405));
    if (!env || !env.APP_TOKEN) return cors(fail("not_configured", MSG_DOWN, 500));
    if ((request.headers.get(TOKEN_HEADER) || "") !== env.APP_TOKEN) return cors(fail("forbidden", MSG_BAD, 403));
    const key = env.GEMINI_API_KEY;
    if (!key) return cors(fail("not_configured", MSG_DOWN, 500));
    const cl = parseInt(request.headers.get("content-length") || "0", 10) || 0;
    const cap = path === "/voice" ? MAX_VOICE_BYTES : MAX_BODY_BYTES;
    if (cl > cap) return cors(fail("too_large", MSG_LONG, 413));
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    if (!(await cooldownOk(ip, COOLDOWN_SEC))) {
      return cors(fail("cooldown", MSG_SLOW, 429));
    }
    const minute = Math.floor(Date.now() / 60000);
    if ((await bumpCounter("https://rl.internal/ip/" + ip + "/" + minute, 120)) > RL_PER_MIN) {
      return cors(fail("rate_limited", MSG_BUSY, 429));
    }
    const day = new Date().toISOString().slice(0, 10);
    if ((await bumpCounter("https://rl.internal/ipday/" + ip + "/" + day, 90000)) > IP_DAY_CAP) {
      return cors(fail("ip_cap", MSG_CAP, 429));
    }
    if ((await bumpCounter("https://rl.internal/day/" + day, 90000)) > DAY_CAP) {
      return cors(fail("rate_limited", MSG_BUSY, 429));
    }
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return cors(fail("bad_request", MSG_BAD, 400));
    }
    const dbg = url.searchParams.get("debug") === "1";
    if (path === "/chat") return cors(await handleChat(body || {}, key, dbg));
    if (path === "/correct") return cors(await handleCorrect(body || {}, key, dbg));
    if (path === "/voice") return cors(await handleVoice(body || {}, key, dbg));
    return cors(fail("not_found", MSG_BAD, 404));
  },
};
