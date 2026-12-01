// MR.10F — Internal, single-job brochure delivery worker.
// No public invocation, no caller-supplied recipients, no vote data.
const encoder = new TextEncoder();
const VERSION = "2026-11-27";
const FILE = "MIDA-Explainer-Brochure.pdf";
const PDF_SHA256 = "964f195c93a5e0e374d51559cf0780ec4b793d7934a9e4921f7960e9a03b7230";
const PDF_SIZE = 174114;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

function reply(code: string, status = 200) {
  return Response.json({ code }, {
    status, headers: { "Cache-Control": "no-store" },
  });
}
async function sha256(bytes: Uint8Array) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}
async function matchesSecret(provided: string, expected: string) {
  if (!/^[0-9a-f]{64}$/.test(provided)) return false;
  const a = await sha256(encoder.encode(provided));
  const b = await sha256(encoder.encode(expected));
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
function base64(bytes: Uint8Array) {
  // Encode one complete binary string, not separately padded chunks.
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply("method_not_allowed", 405);
  const secret = Deno.env.get("MIDA_BROCHURE_WORKER_SECRET") ?? "";
  if (!/^[0-9a-f]{64}$/.test(secret)) return reply("service_unavailable", 503);
  if (!await matchesSecret(req.headers.get("x-mida-worker-secret") ?? "", secret)) {
    return reply("unauthorized", 401);
  }
  const url = Deno.env.get("SUPABASE_URL")?.replace(/\/$/, "");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const replyTo = Deno.env.get("MIDA_REPLY_TO")?.trim();
  if (!url || !serviceKey || !resendKey || !replyTo ||
      replyTo.length > 254 || !EMAIL.test(replyTo)) {
    return reply("configuration_error", 503);
  }
  const headers = {
    apikey: serviceKey,
    Authorization: "Bearer " + serviceKey,
  };
  async function rpc(name: string, body: Record<string, unknown>) {
    const response = await fetch(url + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("database");
    return await response.json();
  }
  try {
    // Verify the immutable brochure edition before claiming a real job.
    const file = await fetch(
      url + "/storage/v1/object/authenticated/mida-brochures/" + FILE,
      { headers, signal: AbortSignal.timeout(12000) },
    );
    if (!file.ok) return reply("storage_error", 503);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length !== PDF_SIZE ||
        Array.from(await sha256(bytes), b => b.toString(16).padStart(2, "0")).join("") !== PDF_SHA256) {
      return reply("brochure_integrity_error", 503);
    }
    const attachment = base64(bytes);
    const jobs = await rpc("mida_claim_brochure_delivery", {});
    if (!Array.isArray(jobs) || jobs.length > 1) throw new Error("claim");
    if (jobs.length === 0) return reply("queue_empty");
    const job = jobs[0];
    if (!job || typeof job.delivery_id !== "string" || !UUID.test(job.delivery_id) ||
        typeof job.processing_token !== "string" || !UUID.test(job.processing_token)) {
      throw new Error("claim");
    }
    async function finish(
      outcome: "sent" | "retry" | "failed",
      providerId: string | null,
      error: string | null,
    ) {
      const done = await rpc("mida_finish_brochure_delivery", {
        p_delivery_id: job.delivery_id,
        p_claim_token: job.processing_token,
        p_outcome: outcome,
        p_provider_message_id: providerId,
        p_error_code: error,
      });
      if (done !== true) throw new Error("completion");
      return reply(outcome === "sent" ? "provider_accepted" :
        outcome === "retry" ? "retry_recorded" : "delivery_failed");
    }
    if (job.document_version !== VERSION ||
        typeof job.recipient_email !== "string" ||
        job.recipient_email.length > 254 || !EMAIL.test(job.recipient_email)) {
      return await finish("failed", null, "configuration_error");
    }
    let response: Response;
    try {
      response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + resendKey,
          "Content-Type": "application/json",
          "Idempotency-Key": "mida-brochure/" + job.delivery_id,
        },
        body: JSON.stringify({
          from: "MIDA Review <brochure@midareview.com>",
          to: [job.recipient_email],
          reply_to: replyTo,
          subject: "Your requested MIDA explainer brochure",
          text: "Thank you for participating in the MIDA Review poll. The PDF brochure you requested is attached. This message is for your brochure request only; it does not subscribe you to future updates.",
          attachments: [{ filename: FILE, content: attachment }],
        }),
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      return await finish("retry", null, "provider_timeout");
    }
    if (response.ok) {
      // An ambiguous success must reuse the same idempotency key on retry.
      let result;
      try { result = await response.json(); } catch {
        return await finish("retry", null, "provider_unavailable");
      }
      if (typeof result?.id !== "string" ||
          result.id.trim().length < 1 || result.id.length > 128) {
        return await finish("retry", null, "provider_unavailable");
      }
      return await finish("sent", result.id, null);
    }
    if (response.status === 429) return await finish("retry", null, "provider_rate_limit");
    if (response.status === 408 || response.status === 409 || response.status >= 500) {
      return await finish("retry", null, "provider_unavailable");
    }
    return await finish("failed", null,
      response.status === 401 || response.status === 403
        ? "configuration_error" : "provider_rejected");
  } catch {
    // No personal information, credentials, provider response body or job IDs in logs.
    // An abandoned claim can be recovered after the lease expires.
    return reply("service_unavailable", 503);
  }
});
