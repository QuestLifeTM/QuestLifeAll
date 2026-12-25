import { AuthError } from "@supabase/supabase-js";

import { OnboardingError } from "@/services/auth/onboardingService";
import { OnboardingErrorCode, UsernameError } from "@/types/onboarding";
import { getAuthErrorMessage } from "@/utils/authErrors";

const onboardingMessages: Record<OnboardingErrorCode, string> = {
  invalid_code: "That email and code don't match an active invitation. Check both, or ask your super admin for a new code.",
  rate_limited: "Too many attempts. Wait 15 minutes, then try again.",
  send_failed: "We couldn't send the email. Try again in a moment.",
  inviter_inactive: "This invitation is no longer valid. Ask a super admin to invite you again.",
  step_not_available: "Your progress was updated. Check this step and try again.",
  unauthorized: "Your session expired. Please sign in again.",
  network: "Check your connection and try again.",
  unknown: "Something went wrong. Please try again.",
};

export const usernameMessages: Record<UsernameError, string> = {
  required: "Choose a username.",
  format: "Use 3-20 letters, numbers or underscores.",
  taken: "That username is taken. Try another.",
};

export function getOnboardingErrorMessage(error: unknown) {
  if (error instanceof OnboardingError) return onboardingMessages[error.code] ?? onboardingMessages.unknown;
  if (error instanceof AuthError) {
    if (error.code === "otp_expired") return "That code is wrong or has expired.";
    if (error.code === "weak_password") return "That password is too easy to guess. Choose a different one.";
    if (error.code === "reauthentication_needed") return "To keep your account safe, sign out and verify your email again before changing your password.";
  }
  return getAuthErrorMessage(error);
}

export function getCurrentPasswordErrorMessage(error: unknown) {
  if (error instanceof AuthError && error.code === "invalid_credentials") return "That password isn't right. Try again, or set a new one.";
  return getOnboardingErrorMessage(error);
}
