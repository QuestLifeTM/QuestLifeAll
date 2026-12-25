import { AuthError } from "@supabase/supabase-js";

import { EmailNotVerifiedError } from "@/services/auth/authService";

export function getAuthErrorMessage(error: unknown) {
  if (error instanceof EmailNotVerifiedError) {
    return "Please verify your email before signing in.";
  }

  const message =
    error instanceof AuthError || error instanceof Error
      ? error.message.toLowerCase()
      : "";

  if (message.includes("invalid login credentials")) {
    return "Invalid email or password.";
  }

  if (message.includes("admin_account_disabled") || message.includes("disabled")) {
    return "This admin account is disabled.";
  }

  if (message.includes("admin_access_required")) {
    return "This account does not have admin access. If you were invited, use your invitation code.";
  }

  if (message.includes("already registered") || message.includes("already exists")) {
    return "An account with this email already exists.";
  }

  if (message.includes("already confirmed")) {
    return "This email is already confirmed. Please log in.";
  }

  if (message.includes("invalid email")) {
    return "Enter a valid email address.";
  }

  if (message.includes("email not confirmed")) {
    return "Please verify your email before signing in.";
  }

  if (message.includes("otp") || message.includes("token")) {
    return "The verification link is invalid or expired.";
  }

  if (message.includes("network") || message.includes("fetch")) {
    return "Network error. Check your connection and try again.";
  }

  if (message.includes("rate") || message.includes("too many")) {
    return "Too many attempts. Please wait a moment and try again.";
  }

  if (message.includes("jwt") || message.includes("session")) {
    return "Your session expired. Please sign in again.";
  }

  return "Something went wrong. Please try again.";
}
