import { useState } from "react";
import { View } from "react-native";

import { AllSet, FinishStep } from "@/components/onboarding/FinishStep";
import { useSubmit } from "@/components/onboarding/hooks";
import { STEP_COUNT } from "@/components/onboarding/OnboardingProgress";
import { OnboardingShell } from "@/components/onboarding/OnboardingShell";
import { InlineMessage, TextButton } from "@/components/onboarding/parts";
import { PasswordStep } from "@/components/onboarding/PasswordStep";
import { ProfileStep, UsernameIssue } from "@/components/onboarding/ProfileStep";
import { VerifyEmailStep } from "@/components/onboarding/VerifyEmailStep";
import { useAuth } from "@/contexts/AuthContext";
import { signOut } from "@/services/auth/authService";
import { OnboardingStep } from "@/types/onboarding";

const stepOrder: OnboardingStep[] = ["email", "password", "profile", "finish"];

function SignOutLater() {
  const { busy, error, run } = useSubmit();
  return (
    <View>
      <InlineMessage message={error} />
      <TextButton loading={busy} onPress={() => { void run(signOut); }} title={busy ? "Signing out…" : "Sign out and finish later"} tone="quiet" />
    </View>
  );
}

export default function OnboardingScreen() {
  const { adminState } = useAuth();
  const [editing, setEditing] = useState(false);
  const [issue, setIssue] = useState<UsernameIssue | null>(null);
  const [celebrating, setCelebrating] = useState(false);

  if (adminState?.state !== "onboarding") return null;

  const { email, existingAccount, profile } = adminState;
  const step = adminState.step === "finish" && editing ? "profile" : adminState.step;

  if (celebrating) {
    return <OnboardingShell current={STEP_COUNT} motionKey="all-set"><AllSet /></OnboardingShell>;
  }

  return (
    <OnboardingShell current={stepOrder.indexOf(step)} footer={<SignOutLater />} motionKey={step}>
      {step === "email" ? <VerifyEmailStep email={email} /> : null}
      {step === "password" ? <PasswordStep email={email} existingAccount={existingAccount} /> : null}
      {step === "profile" ? (
        <ProfileStep
          editing={editing}
          initialIssue={issue}
          onSaved={() => { setEditing(false); setIssue(null); }}
          profile={profile}
        />
      ) : null}
      {step === "finish" ? (
        <FinishStep
          email={email}
          onCelebrate={() => setCelebrating(true)}
          onEdit={(nextIssue) => { setIssue(nextIssue); setEditing(true); }}
          profile={profile}
        />
      ) : null}
    </OnboardingShell>
  );
}
