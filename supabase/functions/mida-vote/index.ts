// MR.10J — Public poll with optional private contacts, feedback and one-time brochure delivery.
import { isIP } from "node:net";

// Exact allowed origins; bind the CAPTCHA hostname to the requesting origin.
const ALLOWED_ORIGINS = new Map([
  ["https://mijanscripts.github.io", "mijanscripts.github.io"],
  ["https://midareview.com", "midareview.com"],
  ["https://www.midareview.com", "www.midareview.com"],
]);
const ACTION = "mida_vote";
const options = new Set(["accept", "review", "reject"]);
const counties = new Set([
  "Bomi", "Bong", "Gbarpolu", "Grand Bassa", "Grand Cape Mount",
  "Grand Gedeh", "Grand Kru", "Lofa", "Margibi", "Maryland",
  "Montserrado", "Nimba", "River Cess", "River Gee", "Sinoe", "Diaspora",
]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const encoder = new TextEncoder();

async function readBody(req: Request): Promise<unknown> {
  const reader = req.body?.getReader();
  if (!reader) throw new Error("body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let length = 0, body = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 32768) {
        await reader.cancel();
        throw new Error("body");
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } finally { reader.releaseLock(); }
}
async function digest(key: CryptoKey, scope: string, value: string) {
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode("mida-review:" + scope + ":" + value));
  return Array.from(new Uint8Array(signature), b => b.toString(16).padStart(2, "0")).join("");
}
function clientIp(req: Request): string | null {
  // Never fall back to caller-controlled X-Forwarded-For.
  // Verify this hosted ingress contract before opening the poll.
  const ip = req.headers.get("cf-connecting-ip")?.trim() ?? "";
  const family = isIP(ip);
  if (family === 4) return ip;
  if (family === 6) {
    const normalized = new URL("http://[" + ip + "]/").hostname.slice(1, -1);
    // Treat IPv4-mapped addresses consistently.
    if (normalized.startsWith("::ffff:")) {
      const parts = normalized.slice(7).split(":");
      if (parts.length === 2) {
        const a = parseInt(parts[0], 16), b = parseInt(parts[1], 16);
        return [a >> 8, a & 255, b >> 8, b & 255].join(".");
      }
    }
    return normalized;
  }
  return null;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const hostname = ALLOWED_ORIGINS.get(origin);
  const cors: Record<string, string> = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type",
    "Vary": "Origin",
    "Cache-Control": "no-store",
  };
  if (hostname) cors["Access-Control-Allow-Origin"] = origin;
  function reply(code: string, status: number) {
    return Response.json({ code }, { status, headers: cors });
  }
  if (!hostname) return reply("origin_not_allowed", 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply("method_not_allowed", 405);
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return reply("invalid_request", 415);

  let input: unknown;
  try { input = await readBody(req); } catch { return reply("invalid_request", 400); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return reply("invalid_request", 400);
  const { option, county, browser_id, token, message = "", name = "", contact_number = "", email = "", brochure_requested = false } = input as Record<string, unknown>;
  if (typeof option !== "string" || !options.has(option) ||
      typeof county !== "string" || !counties.has(county) ||
      typeof browser_id !== "string" || !uuid.test(browser_id) ||
      typeof token !== "string" || !token.length || token.length > 2048) {
    return reply("invalid_request", 400);
  }

  // Older clients may omit optional fields. Contact details are independent
  // of brochure consent; subscriptions remain disabled.
  if (typeof brochure_requested !== "boolean" ||
      typeof message !== "string" || message.length > 2000 ||
      /[\u0000\uD800-\uDFFF]/u.test(message) ||
      typeof email !== "string" || email.length > 254) {
    return reply("invalid_request", 400);
  }
  if (typeof name !== "string" || name.length > 120 ||
      /[\u0000-\u001f\u007f-\u009f\uD800-\uDFFF]/u.test(name)) {
    return reply("invalid_name", 400);
  }
  if (typeof contact_number !== "string" || contact_number.length > 40) {
    return reply("invalid_whatsapp", 400);
  }
  const fullName = name.trim();
  const contactInput = contact_number.trim();
  const contact = contactInput.replace(/[ ()-]/g, "");
  if (contactInput && (
      !/^\+?[0-9 ()-]+$/.test(contactInput) ||
      !/^\+?[0-9]{7,15}$/.test(contact))) {
    return reply("invalid_whatsapp", 400);
  }
  const feedback = message.trim();
  const recipient = brochure_requested ? email.trim().toLowerCase() : "";
  if (brochure_requested && (
      recipient.length < 3 || recipient.length > 254 ||
      !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(recipient) ||
      /[\u0000-\u001f\u007f\uD800-\uDFFF]/u.test(recipient))) {
    return reply("invalid_email", 400);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const hmac = Deno.env.get("POLL_HMAC_SECRET");
  const turnstile = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!url || !serviceKey || !hmac || !/^[0-9a-f]{64}$/i.test(hmac) || !turnstile) return reply("service_unavailable", 503);
  const ip = clientIp(req);
  if (!ip) return reply("service_unavailable", 503);

  try {
    const key = await crypto.subtle.importKey("raw", Uint8Array.from(hmac.match(/../g)!, x => parseInt(x, 16)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const networkDigest = await digest(key, "network", ip);
    const voterDigest = await digest(key, "voter", browser_id.toLowerCase());
    const browserDigest = await digest(key, "browser", browser_id.toLowerCase());

    async function rpc(name: string, body: Record<string, unknown>): Promise<unknown> {
      const res = await fetch(url!.replace(/\/$/, "") + "/rest/v1/rpc/" + name, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: serviceKey!, Authorization: "Bearer " + serviceKey! },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error("database");
      return await res.json();
    }
    // Bound the creation of browser limiter records by applying the network limit first.
    for (const [scope, identifier] of [["network", networkDigest], ["browser", browserDigest]]) {
      const allowed = await rpc("mida_check_rate_limit", { p_scope: scope, p_identifier_digest_hex: identifier });
      if (allowed === false) return reply("rate_limited", 429);
      if (allowed !== true) throw new Error("rate_limit");
    }

    const verification = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: turnstile, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(8000),
    });
    if (!verification.ok) throw new Error("captcha_provider");
    const result = await verification.json();
    if (result.success !== true || result.hostname !== hostname || result.action !== ACTION) {
      return reply("captcha_failed", 400);
    }
    const tokenDigest = await digest(key, "captcha", token);
    // The extended RPC reuses the verified vote function and atomically
    // records optional feedback and the one-time delivery request.
    const outcome = await rpc("mida_submit_vote_extended", {
      p_option_code: option,
      p_county: county,
      p_voter_digest_hex: voterDigest,
      p_token_digest_hex: tokenDigest,
      p_message: feedback || null,
      p_name: fullName || null,
      p_email: recipient || null,
      p_whatsapp: contact || null,
      p_brochure_requested: brochure_requested,
      p_updates_requested: false,
    });
    switch (outcome) {
      case "vote_accepted": return reply(outcome, 200);
      case "already_voted": return reply(outcome, 409);
      case "captcha_already_used": return reply(outcome, 409);
      case "poll_closed": return reply(outcome, 409);
      case "invalid_email": case "invalid_whatsapp": return reply(outcome, 400);
      case "invalid_voter": case "invalid_option": case "invalid_county": case "invalid_captcha":
      case "invalid_feedback": case "invalid_consent": return reply("invalid_request", 400);
      default: return reply("service_unavailable", 503);
    }
  } catch {
    // Never log tokens, identifiers, votes, contacts, secrets, or raw IP addresses.
    return reply("service_unavailable", 503);
  }
});
