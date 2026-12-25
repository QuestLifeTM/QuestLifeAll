import { SUPABASE_CONFIG_ERROR } from "@/lib/env";
import { isSupabaseConfigured } from "@/lib/supabase";
import { supabase } from "@/lib/supabase";
import { AdminAccountState } from "@/types/onboarding";

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function assertSupabaseConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error(SUPABASE_CONFIG_ERROR);
  }
}

export class EmailNotVerifiedError extends Error {
  email: string;

  constructor(email: string) {
    super("EMAIL_NOT_VERIFIED");
    this.email = email;
    this.name = "EmailNotVerifiedError";
  }
}

export function isUserEmailVerified(user: {
  confirmed_at?: string | null;
  email_confirmed_at?: string | null;
}) {
  return Boolean(user.email_confirmed_at ?? user.confirmed_at);
}

function isEmailNotConfirmedError(error: { message?: string }) {
  return error.message?.toLowerCase().includes("email not confirmed") ?? false;
}

/** Asks the server what this account may do. Never decide access from anything else. */
export async function getMyAdminState() {
  assertSupabaseConfigured();
  const { data, error } = await supabase.rpc("get_my_admin_state");
  if (error) throw error;
  return data as AdminAccountState;
}

export async function signInWithEmail(email: string, password: string): Promise<AdminAccountState> {
  assertSupabaseConfigured();
  const normalizedEmail = normalizeEmail(email);
  const { data, error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });

  if (error) {
    if (isEmailNotConfirmedError(error)) throw new EmailNotVerifiedError(normalizedEmail);
    throw error;
  }
  if (!isUserEmailVerified(data.user)) {
    await supabase.auth.signOut();
    throw new EmailNotVerifiedError(normalizedEmail);
  }

  const state = await getMyAdminState();
  if (state.state === "active") await recordAdminLogin();
  if (state.state !== "disabled" && state.state !== "none") return state;

  await supabase.auth.signOut();
  throw new Error(state.state === "disabled" ? "ADMIN_ACCOUNT_DISABLED" : "ADMIN_ACCESS_REQUIRED");
}

export async function recordAdminLogin() {
  assertSupabaseConfigured();
  const { error } = await supabase.rpc("record_admin_login");

  if (error) throw error;
}

export async function recordAdminLogout() {
  assertSupabaseConfigured();
  const { error } = await supabase.rpc("record_admin_logout");

  if (error) throw error;
}

export async function exchangeAuthCodeForSession(code: string) {
  assertSupabaseConfigured();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
  return data;
}

export async function updatePassword(password: string) {
  assertSupabaseConfigured();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    throw error;
  }
}

export async function signOut() {
  assertSupabaseConfigured();
  await recordAdminLogout().catch(() => undefined);
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}
