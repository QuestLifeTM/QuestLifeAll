import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { PrimaryButton } from "@/components/auth/AuthControls";
import { CodeEntry } from "@/components/onboarding/CodeEntry";
import { useSubmit } from "@/components/onboarding/hooks";
import { InlineMessage, StepHeader } from "@/components/onboarding/parts";
import { T } from "@/components/theme";
import { useAuth } from "@/contexts/AuthContext";
import { sendVerificationCode, syncOnboarding } from "@/services/auth/onboardingService";

export function VerifyEmailStep({ email }: { email: string }) {
  const { refreshAdminState } = useAuth();
  const [checking, setChecking] = useState(true);
  const [sent, setSent] = useState<boolean | null>(null);
  const { busy, error, run } = useSubmit();
  const refresh = useRef(refreshAdminState);

  // Someone arriving from /invite has just proven their email, but the server may not have recorded it yet.
  useEffect(() => {
    let mounted = true;
    syncOnboarding()
      .then((state) => (mounted ? refresh.current(state) : undefined))
      .catch(() => undefined)
      .finally(() => { if (mounted) setChecking(false); });
    return () => { mounted = false; };
  }, []);

  if (sent !== null) {
    return <CodeEntry alreadySent={!sent} email={email} onResend={sendVerificationCode} />;
  }

  if (checking) {
    return <View accessibilityLabel="Checking your progress" accessibilityRole="progressbar" style={styles.checking}><ActivityIndicator color={T.blue} /></View>;
  }

  return (
    <>
      <StepHeader icon="mail-outline" title="Verify your email">{`We'll send a code to ${email} to confirm this invitation is yours.`}</StepHeader>
      <View style={styles.form}>
        <InlineMessage message={error} />
        <PrimaryButton
          disabled={busy}
          loading={busy}
          onPress={() => { void run(async () => setSent((await sendVerificationCode()).sent)); }}
          title={busy ? "Sending…" : "Email me a code"}
        />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  checking: { minHeight: 200, alignItems: "center", justifyContent: "center" },
  form: { gap: 20 },
});
