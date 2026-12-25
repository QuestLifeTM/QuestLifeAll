import { resetPasswordSchema } from "@/validation/authSchemas";

export const MIN_CODE_LENGTH = 6;

const INVITATION_LENGTH = 16;

export function formatInvitationCode(value: string) {
  const characters = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, INVITATION_LENGTH);
  return characters.match(/.{1,4}/g)?.join("-") ?? "";
}

export function isInvitationCodeComplete(value: string) {
  return value.replace(/-/g, "").length === INVITATION_LENGTH;
}

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(value));
}

export function isUsername(value: string) {
  return /^[A-Za-z0-9_]{3,20}$/.test(value);
}

export function isNewPasswordReady(password: string, confirmPassword: string) {
  return resetPasswordSchema.safeParse({ password, confirmPassword }).success;
}
