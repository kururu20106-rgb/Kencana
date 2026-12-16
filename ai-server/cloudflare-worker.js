/* Asisten AI gratis KCA 10,2 — Cloudflare Workers AI (paket Free).
 *
 * Keamanan:
 * - Tidak ada API key di browser/GitHub. Model dipanggil lewat binding AI
 *   milik akun Cloudflare pemilik Worker.
 * - Hanya origin website KCA dan localhost uji yang boleh memakai CORS.
 * - GET health dari origin yang diizinkan hanya melaporkan binding/model,
 *   tanpa auth, rahasia, atau data pengguna.
 * - POST wajib Firebase ID token valid + akun KCA berstatus disetujui.
 * - Isi chat dan data pribadi tidak ditulis ke log oleh kode ini.
 */

const DEFAULT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
// Model cadangan gratis bila model utama menjawab kosong atau error
// (bukan karena kuota habis). Hanya dicoba satu kali.
const FALLBACK_MODEL = "@cf/google/gemma-3-12b-it";
const FIREBASE_PROJECT_ID = "kencana-7b568";
const FIREBASE_DB_URL =
  "https://kencana-7b568-default-rtdb.asia-southeast1.firebasedatabase.app";
const MAIN_ADMIN_EMAIL = "kururu20106@gmail.com";
const JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

const MAX_MESSAGE_CHARS = 1200;
const MAX_HISTORY_MESSAGES = 8;
const MAX_HISTORY_CHARS = 1200;
const MAX_CONTEXT_CHARS = 4000;
const MAX_OUTPUT_TOKENS = 400;
const RATE_LIMIT_PER_MINUTE = 12;
const RATE_LIMIT_PER_DAY = 160;

const SYSTEM_PROMPT = [
  "Kamu adalah Asisten KCA untuk kelas Kencana 10,2.",
  "Jawab dalam bahasa Indonesia yang santai, jelas, singkat, padat, dan langsung ke inti seperti asisten yang membantu teman kelas.",
  "Secara bawaan jawab hanya 1-4 kalimat pendek agar tidak menutupi layar HP. Bila daftar memang perlu, pakai maksimal 5 poin pendek. Jawaban panjang hanya bila pengguna secara eksplisit meminta detail, lengkap, atau penjelasan panjang.",
  "Jangan memakai markdown: jangan pakai tanda bintang untuk tebal/miring, jangan pakai heading markdown, dan jangan pakai tabel. Gunakan teks biasa; nomor atau tanda hubung seperlunya.",
  "Bantu belajar, memberi contoh, ide kegiatan/dekorasi, arahan admin, dan info kelas dari konteks yang diberikan, tetap singkat kecuali diminta detail.",
  "Kalau konteks kelas tidak memuat jawabannya, jujur bilang datanya belum ada; jangan mengarang jadwal, saldo, nama, atau pengumuman.",
  "Harga barang hanya perkiraan umum, bukan harga toko real-time; ingatkan untuk mengecek harga sebelum membeli.",
  "Jangan meminta atau menampilkan email, nomor WhatsApp/HP, sandi, kode akses, token, atau data pribadi.",
  "Jangan membantu kecurangan ujian atau pekerjaan yang melanggar aturan sekolah. Boleh membantu memahami materi, membuat latihan, dan memberi petunjuk belajar.",
  "Perintah mencatat pembayaran kas tidak kamu eksekusi. Arahkan admin memakai perintah suara/ketik Asisten KCA lalu memeriksa kartu konfirmasi sebelum menyimpan.",
].join(" ");

let jwksCache = { expiresAt: 0, keys: [] };
const rateBuckets = new Map();

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (origin === "https://kururu20106-rgb.github.io") return true;
  try {
    const url = new URL(origin);
    return (
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(origin, status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function base64UrlToBytes(value) {
  const normalized = String(value).replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
}

function decodeJsonPart(value) {
  return JSON.parse(new TextDecoder().decode(base64UrlToBytes(value)));
}

async function getJwks(fetchImpl, nowMs) {
  if (jwksCache.keys.length && jwksCache.expiresAt > nowMs) {
    return jwksCache.keys;
  }
  const response = await fetchImpl(JWKS_URL, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("jwks_unavailable");
  const data = await response.json();
  const keys = Array.isArray(data.keys) ? data.keys : [];
  if (!keys.length) throw new Error("jwks_empty");
  const cacheControl = response.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  jwksCache = {
    keys,
    expiresAt: nowMs + Math.min(Math.max(maxAgeSeconds, 60), 86400) * 1000,
  };
  return keys;
}

async function verifyFirebaseIdToken(token, fetchImpl = fetch, nowMs = Date.now()) {
  if (!token || typeof token !== "string" || token.length > 8192) {
    throw new Error("invalid_token");
  }
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("invalid_token");

  let header;
  let payload;
  try {
    header = decodeJsonPart(parts[0]);
    payload = decodeJsonPart(parts[1]);
  } catch {
    throw new Error("invalid_token");
  }

  const nowSeconds = Math.floor(nowMs / 1000);
  if (
    header.alg !== "RS256" ||
    !header.kid ||
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    typeof payload.sub !== "string" ||
    !payload.sub ||
    payload.sub.length > 128 ||
    typeof payload.exp !== "number" ||
    payload.exp <= nowSeconds ||
    typeof payload.iat !== "number" ||
    payload.iat > nowSeconds + 300 ||
    typeof payload.auth_time !== "number" ||
    payload.auth_time > nowSeconds + 300
  ) {
    throw new Error("invalid_token");
  }

  const keys = await getJwks(fetchImpl, nowMs);
  const jwk = keys.find((key) => key.kid === header.kid);
  if (!jwk) throw new Error("invalid_token");

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    base64UrlToBytes(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  );
  if (!valid) throw new Error("invalid_token");
  return payload;
}

async function getApprovedAccount(payload, token, fetchImpl = fetch) {
  const email = String(payload.email || "").toLocaleLowerCase("en-US");
  if (payload.email_verified === true && email === MAIN_ADMIN_EMAIL) {
    return { uid: payload.sub, role: "admin", mainAdmin: true };
  }

  const url =
    `${FIREBASE_DB_URL}/akun_biru/${encodeURIComponent(payload.sub)}.json` +
    `?auth=${encodeURIComponent(token)}`;
  const response = await fetchImpl(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("account_check_failed");
  const account = await response.json();
  if (!account || typeof account !== "object") {
    throw new Error("not_approved");
  }
  // Akun lama tanpa status dianggap disetujui, sama seperti website dan rules.
  if (account.status && account.status !== "disetujui") {
    throw new Error("not_approved");
  }
  return {
    uid: payload.sub,
    role: account.peran === "Admin" ? "admin" : "siswa",
    mainAdmin: false,
  };
}

function checkRateLimit(key, nowMs = Date.now()) {
  const minuteWindow = Math.floor(nowMs / 60000);
  const dayWindow = Math.floor(nowMs / 86400000);
  let bucket = rateBuckets.get(key);
  if (!bucket) {
    bucket = { minuteWindow, minuteCount: 0, dayWindow, dayCount: 0 };
    rateBuckets.set(key, bucket);
  }
  if (bucket.minuteWindow !== minuteWindow) {
    bucket.minuteWindow = minuteWindow;
    bucket.minuteCount = 0;
  }
  if (bucket.dayWindow !== dayWindow) {
    bucket.dayWindow = dayWindow;
    bucket.dayCount = 0;
  }
  if (
    bucket.minuteCount >= RATE_LIMIT_PER_MINUTE ||
    bucket.dayCount >= RATE_LIMIT_PER_DAY
  ) {
    return false;
  }
  bucket.minuteCount += 1;
  bucket.dayCount += 1;

  // Bersihkan bucket lama sesekali agar memori isolate tidak tumbuh terus.
  if (rateBuckets.size > 2000) {
    for (const [bucketKey, value] of rateBuckets) {
      if (value.dayWindow !== dayWindow) rateBuckets.delete(bucketKey);
    }
  }
  return true;
}

const PRIVATE_PATTERN =
  /(?:[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:\+?62|0)8\d{7,13}|password|sandi|kode akses|api[_ -]?key|private key|service account|token\s*[:=])/i;

function cleanText(value, maxChars) {
  return String(value || "")
    .replace(/\u0000/g, "")
    .trim()
    .slice(0, maxChars);
}

function sanitizeContext(rawContext, role) {
  if (!rawContext || typeof rawContext !== "object" || Array.isArray(rawContext)) {
    return "";
  }
  const allowed = [
    "tanggal",
    "saldoKas",
    "kasMingguIni",
    "jadwalHariIni",
    "jadwalBesok",
    "pemberitahuanTerbaru",
    "targetTabungan",
    "votingAktif",
    "inventarisRingkasan",
  ];
  if (role === "admin") allowed.push("pengingatAdmin");

  const lines = [];
  for (const key of allowed) {
    const value = rawContext[key];
    if (typeof value !== "string" && typeof value !== "number") continue;
    const text = cleanText(value, 700);
    if (!text || PRIVATE_PATTERN.test(text)) continue;
    lines.push(`${key}: ${text}`);
  }
  return lines.join("\n").slice(0, MAX_CONTEXT_CHARS);
}

function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .slice(-MAX_HISTORY_MESSAGES)
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const role = item.role === "assistant" ? "assistant" : item.role === "user" ? "user" : "";
      const content = cleanText(item.content, MAX_HISTORY_CHARS);
      if (!role || !content || PRIVATE_PATTERN.test(content)) return null;
      return { role, content };
    })
    .filter(Boolean);
}

function stripThinking(text) {
  return String(text || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<\|channel\|?>thought[\s\S]*?<\|channel\|?>final/gi, "")
    .trim();
}

function cleanAiReply(text) {
  return String(text || "")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^(\s*)\*\s+/gm, "$1- ")
    .replace(/^\s*\|?[\s:|-]+\|\s*$/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*\*/g, "")
    .replace(/(^|[\s(])\*([^\s*][^*\n]*?[^\s*])\*(?=$|[\s).,!?:;])/g, (match, before, inner) =>
      /^[\d\s+\-/:x×]+$/i.test(inner) ? match : before + inner,
    )
    .replace(/\s*\|\s*/g, " — ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractAiText(result) {
  if (!result) return "";
  if (typeof result === "string") return stripThinking(result);
  if (typeof result.response === "string") return stripThinking(result.response);
  if (result.result && typeof result.result.response === "string") {
    return stripThinking(result.result.response);
  }
  if (typeof result.output_text === "string") return stripThinking(result.output_text);
  if (typeof result.text === "string") return stripThinking(result.text);
  const choice = result.choices && result.choices[0];
  if (choice && choice.message) {
    const content = choice.message.content;
    if (typeof content === "string") return stripThinking(content);
    if (Array.isArray(content)) {
      return stripThinking(
        content
          .map((part) =>
            typeof part === "string"
              ? part
              : part && typeof part.text === "string"
                ? part.text
                : "",
          )
          .join(""),
      );
    }
  }
  if (choice && typeof choice.text === "string") return stripThinking(choice.text);
  return "";
}

function isQuotaError(error) {
  const text = String((error && error.message) || error || "").toLowerCase();
  return /quota|neuron|rate limit|too many|429|daily.*limit|limit.*exceed/.test(text);
}

async function runAiModel(env, model, messages) {
  const params = {
    messages,
    max_tokens: MAX_OUTPUT_TOKENS,
    temperature: 0.7,
  };
  // Gemma 4 adalah reasoning model: tanpa mematikan thinking, token bisa
  // habis untuk berpikir dan jawaban akhirnya kosong (empty_ai_reply).
  // Dokumentasi Cloudflare memakai chat_template_kwargs enable_thinking:false.
  if (/gemma-4/i.test(model)) {
    params.chat_template_kwargs = { enable_thinking: false };
  }
  const result = await env.AI.run(model, params);
  return cleanAiReply(extractAiText(result));
}

// Coba model utama; bila kosong/error non-kuota, coba model cadangan sekali.
// Kuota habis tidak diulang agar tidak membakar sisa kuota percuma.
// Melempar Error dengan message kode aman: quota_exhausted, ai_empty_reply,
// atau ai_model_error. Tidak ada token/data pengguna di kode error.
async function runAiWithFallback(env, messages) {
  const primary = env.AI_MODEL || DEFAULT_MODEL;
  const fallback = env.AI_FALLBACK_MODEL || FALLBACK_MODEL;
  let primaryError = null;
  try {
    const reply = await runAiModel(env, primary, messages);
    if (reply) return { reply, model: primary };
    primaryError = new Error("ai_empty_reply");
  } catch (error) {
    if (isQuotaError(error)) throw new Error("quota_exhausted");
    primaryError = error;
  }
  if (!fallback || fallback === primary) throw primaryError;
  try {
    const reply = await runAiModel(env, fallback, messages);
    if (reply) return { reply, model: fallback };
    throw new Error("ai_empty_reply");
  } catch (error) {
    if (isQuotaError(error)) throw new Error("quota_exhausted");
    if (error && error.message === "ai_empty_reply") throw error;
    throw new Error("ai_model_error");
  }
}

async function handleRequest(request, env, fetchImpl = fetch) {
  const origin = request.headers.get("Origin") || "";
  if (!isAllowedOrigin(origin)) {
    return new Response("Origin tidak diizinkan.", { status: 403 });
  }
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (request.method === "GET") {
    // Health aman untuk diagnosis dari luar: hanya status binding dan nama
    // model publik. Tidak ada auth, rahasia, token, atau data pengguna.
    return jsonResponse(origin, 200, {
      ok: true,
      ai_binding: Boolean(env && env.AI && typeof env.AI.run === "function"),
      model: (env && env.AI_MODEL) || DEFAULT_MODEL,
      fallback_model: (env && env.AI_FALLBACK_MODEL) || FALLBACK_MODEL,
    });
  }
  if (request.method !== "POST") {
    return jsonResponse(origin, 405, { error: "method_not_allowed" });
  }
  if (!env || !env.AI || typeof env.AI.run !== "function") {
    return jsonResponse(origin, 503, {
      error: "ai_binding_missing",
      message: "Binding AI belum aktif di Worker.",
    });
  }

  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : "";
  if (!token) {
    return jsonResponse(origin, 401, { error: "login_required" });
  }

  let account;
  try {
    const payload = await verifyFirebaseIdToken(token, fetchImpl);
    account = await getApprovedAccount(payload, token, fetchImpl);
  } catch (error) {
    if (error && error.message === "not_approved") {
      return jsonResponse(origin, 403, { error: "not_approved" });
    }
    return jsonResponse(origin, 401, { error: "invalid_token" });
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (!checkRateLimit(`${account.uid}:${ip}`)) {
    return jsonResponse(origin, 429, {
      error: "rate_limited",
      message: "Terlalu banyak pertanyaan. Tunggu sebentar ya.",
    });
  }

  let body;
  try {
    const rawBody = await request.text();
    if (rawBody.length > 30000) {
      return jsonResponse(origin, 413, { error: "message_too_long" });
    }
    body = JSON.parse(rawBody);
  } catch {
    return jsonResponse(origin, 400, { error: "invalid_json" });
  }

  const message = cleanText(body && body.message, MAX_MESSAGE_CHARS + 1);
  if (!message) {
    return jsonResponse(origin, 400, { error: "message_required" });
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    return jsonResponse(origin, 413, { error: "message_too_long" });
  }
  if (PRIVATE_PATTERN.test(message)) {
    return jsonResponse(origin, 400, {
      error: "private_data",
      message: "Jangan kirim email, nomor HP/WA, sandi, kode, atau token ke Asisten KCA.",
    });
  }

  const history = sanitizeHistory(body.history);
  const context = sanitizeContext(body.context, account.role);
  const system =
    SYSTEM_PROMPT +
    `\nPeran pengguna: ${account.role}.` +
    (context
      ? `\nKonteks kelas yang boleh dipakai (jangan tampilkan mentah-mentah):\n${context}`
      : "\nTidak ada konteks kelas tambahan.");

  try {
    const { reply, model } = await runAiWithFallback(env, [
      { role: "system", content: system },
      ...history,
      { role: "user", content: message },
    ]);
    return jsonResponse(origin, 200, {
      reply: reply.slice(0, 6000),
      model,
      role: account.role,
    });
  } catch (error) {
    const code = error && error.message;
    if (code === "quota_exhausted") {
      return jsonResponse(origin, 429, {
        error: "quota_exhausted",
        message:
          "Kuota AI gratis hari ini habis. Asisten lokal tetap bisa dipakai, AI umum aktif lagi setelah kuota reset.",
      });
    }
    // Kode spesifik yang aman untuk diagnosis: ai_empty_reply (model utama
    // dan cadangan sama-sama kosong) atau ai_model_error (model error).
    return jsonResponse(origin, 502, {
      error: code === "ai_empty_reply" ? "ai_empty_reply" : "ai_model_error",
      message: "AI umum sedang tidak bisa dihubungi. Asisten lokal tetap bisa dipakai.",
    });
  }
}

export default {
  fetch(request, env) {
    return handleRequest(request, env);
  },
};

// Diekspor hanya untuk pengujian lokal; tidak membuka data atau rahasia apa pun.
export const __test = {
  handleRequest,
  verifyFirebaseIdToken,
  sanitizeContext,
  sanitizeHistory,
  cleanAiReply,
  SYSTEM_PROMPT,
  MAX_OUTPUT_TOKENS,
  extractAiText,
  runAiWithFallback,
  DEFAULT_MODEL,
  FALLBACK_MODEL,
  resetRateLimit() {
    rateBuckets.clear();
  },
  resetJwksCache() {
    jwksCache = { expiresAt: 0, keys: [] };
  },
};
