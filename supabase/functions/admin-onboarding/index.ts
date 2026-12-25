import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2.110.0";

import { sendCodeEmail } from "./email.ts";

const headers = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};

class RequestError extends Error {
  constructor(readonly code: string, readonly status: number) {
    super(code);
  }
}

type Json = Record<string, unknown>;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { headers, status });
}

function requiredEnv(name: string) {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing ${name}`);
  return value;
}

function text(value: unknown, max: number) {
  if (typeof value !== "string" || value.length > max) throw new RequestError("unknown", 400);
  return value.trim();
}

function clientAddress(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

async function rpc<T = Json>(admin: SupabaseClient, name: string, args: Json) {
  const { data, error } = await admin.rpc(name, args);
  if (error) throw new Error(`${name} failed: ${error.code} ${error.message}`);
  return data as T;
}

/** Forgives case, separators and look-alike characters in a typed code. */
async function hashInvitationCode(code: string) {
  const normalized = code.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function randomPassword() {
  return `Aa1!${crypto.randomUUID()}${crypto.randomUUID()}`.slice(0, 72);
}

/** Creates the one-time code in Supabase Auth without Auth sending its own email. */
async function emailCode(admin: SupabaseClient, email: string, purpose: "verify" | "reset") {
  if (!(await rpc<boolean>(admin, "admin_onboarding_claim_send", { p_email: email }))) return false;
  try {
    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (error) throw error;
    await sendCodeEmail(email, data.properties.email_otp, purpose);
  } catch (sendError) {
    await rpc(admin, "admin_onboarding_claim_send", { p_email: email, p_release: true });
    console.error("Admin code email failed", sendError instanceof Error ? sendError.message : "Unknown error");
    throw new RequestError("send_failed", 502);
  }
  return true;
}

async function requireUser(req: Request, admin: SupabaseClient) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new RequestError("unauthorized", 401);
  return { token, user: data.user };
}

/** Reads how a session signed in. Call only with a token requireUser has validated. */
function signInTimes(token: string) {
  const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const claims = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "="))) as {
    amr?: { method: string; timestamp: number }[];
  };
  const at = (method: string) => {
    const entry = claims.amr?.find((item) => item.method === method);
    return entry ? new Date(entry.timestamp * 1000).toISOString() : null;
  };
  return { p_otp_at: at("otp"), p_password_at: at("password") };
}

function sync(admin: SupabaseClient, user: User, token: string) {
  return rpc(admin, "admin_onboarding_sync", { p_user: user.id, ...signInTimes(token) });
}

async function redeem(req: Request, admin: SupabaseClient, input: Json) {
  const codeHash = await hashInvitationCode(text(input.code, 64));
  const check = await rpc(admin, "admin_onboarding_check_code", {
    p_email: text(input.email, 254),
    p_code_hash: codeHash,
    p_ip: clientAddress(req),
  });
  if (check.error) {
    throw new RequestError(String(check.error), check.error === "rate_limited" ? 429 : 400);
  }

  const email = String(check.email);
  let userId = check.userId as string | null;
  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: false });
    if (error) throw error;
    userId = data.user.id;
  } else if (!check.confirmed) {
    // Someone else may have registered this address and set a password without ever
    // proving they own it. Replace it so it cannot work once the invitee verifies.
    const { error } = await admin.auth.admin.updateUserById(userId, { password: randomPassword() });
    if (error) throw error;
  }

  const bound = await rpc<boolean>(admin, "admin_onboarding_bind", {
    p_invite: check.inviteId,
    p_code_hash: codeHash,
    p_user: userId,
    // An unconfirmed account has no usable password, so it is set up like a new one.
    p_created: !check.confirmed,
  });
  if (!bound) throw new RequestError("invalid_code", 400);
  return { sent: await emailCode(admin, email, "verify") };
}

async function requestReset(req: Request, admin: SupabaseClient, input: Json) {
  const email = text(input.email, 254).toLowerCase();
  const allowed = await rpc<boolean>(admin, "admin_onboarding_can_reset", {
    p_email: email,
    p_ip: clientAddress(req),
  });
  // Sent after responding, so neither the answer nor its timing reveals who is an admin.
  if (allowed) {
    EdgeRuntime.waitUntil(emailCode(admin, email, "reset").catch(() => undefined));
  }
  return { ok: true };
}

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "unknown" }, 405);

  try {
    const input = (await req.json()) as Json;
    const admin = createClient(requiredEnv("SUPABASE_URL"), requiredEnv("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    if (input.action === "redeem") return json(await redeem(req, admin, input));
    if (input.action === "request_reset") return json(await requestReset(req, admin, input));

    const { token, user } = await requireUser(req, admin);
    if (input.action === "state") return json(await sync(admin, user, token));

    if (input.action === "send_code") {
      const state = await sync(admin, user, token);
      if (state.state !== "onboarding" || state.step !== "email") throw new RequestError("step_not_available", 409);
      return json({ sent: await emailCode(admin, String(state.email), "verify") });
    }

    if (input.action === "save_profile") {
      const result = await rpc(admin, "admin_onboarding_save_profile", {
        p_user: user.id,
        p_draft: input.profile && typeof input.profile === "object" ? input.profile : {},
        p_submit: input.submit === true,
      });
      if (result.error) throw new RequestError(String(result.error), 409);
      return json(result);
    }

    if (input.action === "complete") {
      const result = await rpc(admin, "admin_onboarding_complete", { p_user: user.id });
      if (result.error) throw new RequestError(String(result.error), 409);
      return json(result);
    }

    return json({ error: "unknown" }, 400);
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.code }, error.status);
    console.error("admin-onboarding failed", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "unknown" }, 500);
  }
});
