import { FunctionsHttpError } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase";
import {
  AdminAccountState,
  OnboardingErrorCode,
  OnboardingProfile,
  SaveProfileResult,
} from "@/types/onboarding";

export class OnboardingError extends Error {
  code: OnboardingErrorCode;

  constructor(code: OnboardingErrorCode) {
    super(code);
    this.code = code;
    this.name = "OnboardingError";
  }
}

async function invoke<T>(payload: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("admin-onboarding", { body: payload });
  if (!error) return data as T;
  if (error instanceof FunctionsHttpError) {
    const body = (await (error.context as Response).json().catch(() => null)) as { error?: OnboardingErrorCode } | null;
    throw new OnboardingError(body?.error ?? "unknown");
  }
  throw new OnboardingError("network");
}

/** Checks the invitation code and emails a verification code. `sent` is false when one went out under a minute ago. */
export function redeemInvitation(email: string, code: string) {
  return invoke<{ sent: boolean }>({ action: "redeem", email, code });
}

/** Resends the verification code to a signed-in invitee who still has to verify their email. */
export function sendVerificationCode() {
  return invoke<{ sent: boolean }>({ action: "send_code" });
}

/** Records steps proven by the current session, then returns the next one. */
export function syncOnboarding() {
  return invoke<AdminAccountState>({ action: "state" });
}

export function saveOnboardingProfile(profile: OnboardingProfile, submit: boolean) {
  return invoke<SaveProfileResult>({ action: "save_profile", profile, submit });
}

export function completeOnboarding() {
  return invoke<Partial<SaveProfileResult> & { state: AdminAccountState }>({ action: "complete" });
}

/** Always resolves the same way, whether or not the address belongs to an admin. */
export function requestPasswordResetCode(email: string) {
  return invoke<{ ok: true }>({ action: "request_reset", email });
}

/** Signs the person in with an emailed code. Used for onboarding and password resets. */
export async function verifyEmailCode(email: string, code: string) {
  const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code, type: "email" });
  if (error) throw error;
}

/** Sets a new password, then signs in with it so the server can see it works. */
export async function setPasswordAndSignIn(email: string, password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  // A retry after a dropped connection finds the password already saved.
  if (error && error.code !== "same_password") throw error;
  await confirmCurrentPassword(email, password);
}

export async function confirmCurrentPassword(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw error;
}
