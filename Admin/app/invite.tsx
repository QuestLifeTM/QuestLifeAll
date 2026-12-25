import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { CodeEntry } from "@/components/onboarding/CodeEntry";
import { InvitationStep } from "@/components/onboarding/InvitationStep";
import { OnboardingShell } from "@/components/onboarding/OnboardingShell";
import { TextButton } from "@/components/onboarding/parts";
import { normalizeEmail } from "@/components/onboarding/validation";
import { redeemInvitation } from "@/services/auth/onboardingService";

export default function InviteScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(typeof params.email === "string" ? params.email : "");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<boolean | null>(null);
  const normalizedEmail = normalizeEmail(email);

  return (
    <OnboardingShell
      current={0}
      footer={sent === null ? <TextButton onPress={() => router.replace("/(auth)/login")} title="Already set up? Sign in" tone="quiet" /> : null}
      motionKey={sent === null ? "invitation" : "code"}
    >
      {sent === null ? (
        <InvitationStep code={code} email={email} onChangeCode={setCode} onChangeEmail={setEmail} onRedeemed={setSent} />
      ) : (
        <CodeEntry
          alreadySent={!sent}
          email={normalizedEmail}
          onChangeEmail={() => setSent(null)}
          onResend={() => redeemInvitation(normalizedEmail, code)}
        />
      )}
    </OnboardingShell>
  );
}
