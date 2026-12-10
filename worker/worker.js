// Instinct AI tutor proxy for "إسباني كل يوم".
// Paste this whole file into the Cloudflare dashboard (Workers > Edit code), add a
// secret named GEMINI_API_KEY, and deploy. No build step, no npm, no database.
//
// Routes (POST, JSON):
//   /chat     {messages:[{role:"user"|"model",text:"..."}], level:"A1"} -> {ok, reply, correction}
//   /correct  {text:"..."}                                            -> {ok, corrected, explanation}
// Errors: {ok:false, code, message} with message already in Egyptian Arabic.

const ALLOWED_ORIGIN = "https://moatia-nest.github.io";
const MODEL = "gemini-2.5-flash-lite";
const API = "https://generativelanguage.googleapis.com/v1beta/models/";

const MSG_BUSY = "الخدمة مشغولة دلوقتي. جرّب تاني بعد شوية.";
const MSG_DOWN = "مش قادر أوصل للمدرّس دلوقتي. جرّب تاني بعد شوية.";
const MSG_BAD = "مش فاهم الطلب. جرّب تاني.";
const MSG_LONG = "الكلام طويل شوية. قصّره وجرّب تاني.";

function cors(res) {
  res.headers.set("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  res.headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.headers.set("Access-Control-Allow-Headers", "content-type");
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
function fail(code, message, status) {
  return json({ ok: false, code: code, message: message }, status);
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
].join(" ");

const CORRECT_SYSTEM = [
  "You correct one Spanish sentence written by an Egyptian man learning Spanish.",
  "Return the corrected Spanish sentence in the corrected field: natural Spanish, keeping his meaning and his own words where they are already right.",
  "Return the explanation in the explanation field: one or two short sentences in Egyptian Arabic saying what was wrong and why.",
  "If the sentence is already correct, repeat it unchanged and say in Arabic that it is correct.",
  "No markdown, no lists, no emojis. Arabic only in the explanation field.",
].join(" ");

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

async function callGemini(key, system, contents, schema) {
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
          maxOutputTokens: 400,
          responseMimeType: "application/json",
          responseSchema: schema,
        },
        safetySettings: [],
      }),
    });
  } catch (e) {
    return { error: fail("upstream", MSG_DOWN, 502) };
  }
  if (res.status === 429) return { error: fail("rate_limited", MSG_BUSY, 429) };
  if (!res.ok) return { error: fail("upstream", MSG_DOWN, 502) };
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

async function handleChat(body, key) {
  const level = clean(body.level, 8) || "A1";
  const raw = Array.isArray(body.messages) ? body.messages.slice(-8) : [];
  const contents = [];
  for (let i = 0; i < raw.length; i++) {
    const text = clean(raw[i] && raw[i].text, 600);
    if (!text) continue;
    contents.push({
      role: raw[i].role === "model" ? "model" : "user",
      parts: [{ text: text }],
    });
  }
  if (!contents.length || contents[contents.length - 1].role !== "user") return fail("bad_request", MSG_BAD, 400);
  const system = TUTOR_SYSTEM + " His current level in the app is " + level + ".";
  const r = await callGemini(key, system, contents, CHAT_SCHEMA);
  if (r.error) return r.error;
  const reply = clean(r.value.reply, 600);
  if (!reply) return fail("upstream", MSG_DOWN, 502);
  return json({ ok: true, reply: reply, correction: clean(r.value.correction, 140) });
}

async function handleCorrect(body, key) {
  const text = clean(body.text, 600);
  if (!text) return fail("bad_request", MSG_BAD, 400);
  if (text.length > 400) return fail("too_long", MSG_LONG, 413);
  const r = await callGemini(
    key,
    CORRECT_SYSTEM,
    [{ role: "user", parts: [{ text: text }] }],
    CORRECT_SCHEMA
  );
  if (r.error) return r.error;
  const corrected = clean(r.value.corrected, 600);
  if (!corrected) return fail("upstream", MSG_DOWN, 502);
  return json({ ok: true, corrected: corrected, explanation: clean(r.value.explanation, 400) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");
    // Health check: safe to open in a browser. It never shows the key, only whether one is set.
    if (request.method === "GET" && (path === "" || path === "/health")) {
      return cors(json({ ok: true, service: "espanol-ai", key: !!(env && env.GEMINI_API_KEY), model: MODEL }));
    }
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      if (origin && origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      return cors(new Response(null, { status: 204 }));
    }
    if (origin !== ALLOWED_ORIGIN) return new Response(JSON.stringify({ ok: false, code: "forbidden" }), { status: 403, headers: { "content-type": "application/json" } });
    if (request.method !== "POST") return cors(fail("method_not_allowed", MSG_BAD, 405));
    const key = env && env.GEMINI_API_KEY;
    if (!key) return cors(fail("not_configured", MSG_DOWN, 500));
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return cors(fail("bad_request", MSG_BAD, 400));
    }
    if (path === "/chat") return cors(await handleChat(body || {}, key));
    if (path === "/correct") return cors(await handleCorrect(body || {}, key));
    return cors(fail("not_found", MSG_BAD, 404));
  },
};
