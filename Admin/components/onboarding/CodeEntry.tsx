import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { PrimaryButton } from "@/components/auth/AuthControls";
import { OtpInput } from "@/components/auth/OtpInput";
import { useResendCountdown, useSubmit } from "@/components/onboarding/hooks";
import { InlineMessage, StepHeader, TextButton } from "@/components/onboarding/parts";
import { MIN_CODE_LENGTH } from "@/components/onboarding/validation";
import { useAuth } from "@/contexts/AuthContext";
import { syncOnboarding, verifyEmailCode } from "@/services/auth/onboardingService";

type CodeEntryProps = {
  alreadySent: boolean;
  email: string;
  onChangeEmail?: () => void;
  onResend: () => Promise<{ sent: boolean }>;
};

const ALREADY_SENT = "We sent a code less than a minute ago. Use the latest one in your inbox.";

export function CodeEntry({ alreadySent, email, onChangeEmail, onResend }: CodeEntryProps) {
  const { refreshAdminState } = useAuth();
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState<string | null>(alreadySent ? ALREADY_SENT : null);
  const { restart, secondsLeft } = useResendCountdown(true);
  const { busy, error, run, setError } = useSubmit();
  const ready = verified || code.length >= MIN_CODE_LENGTH;

  function submit() {
    if (!ready) return;
    void run(async () => {
      if (!verified) {
        await verifyEmailCode(email, code);
        setVerified(true);
      }
      await refreshAdminState(await syncOnboarding());
    });
  }

  function resend() {
    void run(async () => {
      setResending(true);
      try {
        const { sent } = await onResend();
        setCode("");
        setNotice(sent ? "A new code is on its way. Older codes no longer work." : ALREADY_SENT);
        restart();
      } finally {
        setResending(false);
      }
    });
  }

  const verifying = busy && !resending;
  return (
    <>
      <StepHeader icon="mail-open-outline" title="Check your inbox">{`We sent a verification code to ${email}. It can take a minute to arrive.`}</StepHeader>
      <View style={styles.form}>
        <OtpInput
          autoFocus
          code={code}
          disabled={busy || verified}
          error={error}
          onChangeCode={(value) => { setCode(value); setError(null); }}
          onSubmit={submit}
        />
        <InlineMessage message={verified ? "Your email is verified." : notice} tone="info" />
        <PrimaryButton disabled={!ready || busy} loading={verifying} onPress={submit} title={verifying ? "Verifying…" : verified ? "Continue" : "Verify email"} />
        {verified ? null : (
          <View style={styles.actions}>
            <TextButton
              disabled={busy || secondsLeft > 0}
              loading={resending}
              onPress={resend}
              title={resending ? "Sending…" : secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : "Resend code"}
            />
            {onChangeEmail ? <TextButton disabled={busy} onPress={onChangeEmail} title="Use a different email" tone="quiet" /> : null}
          </View>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  form: { gap: 20 },
  actions: { gap: 4 },
});
