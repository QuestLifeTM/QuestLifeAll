export type OnboardingStep = "email" | "password" | "profile" | "finish";

export type OnboardingProfile = {
  firstName?: string;
  lastName?: string;
  username?: string;
  bio?: string;
};

export type OnboardingState = {
  state: "onboarding";
  step: OnboardingStep;
  email: string;
  expiresAt: string;
  existingAccount: boolean;
  profile: OnboardingProfile;
};

/** The server's answer to "who is this signed-in person to the admin site?" */
export type AdminAccountState =
  | OnboardingState
  | { state: "active" | "disabled" | "expired" | "revoked" | "none" };

export type UsernameError = "required" | "format" | "taken";
export type OnboardingFieldErrors = {
  firstName?: "required";
  lastName?: "required";
  username?: UsernameError;
};

export type SaveProfileResult = {
  errors: OnboardingFieldErrors;
  state: AdminAccountState;
};

export type OnboardingErrorCode =
  | "invalid_code"
  | "rate_limited"
  | "send_failed"
  | "step_not_available"
  | "inviter_inactive"
  | "unauthorized"
  | "network"
  | "unknown";
