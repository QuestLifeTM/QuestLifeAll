import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AuthInput, PrimaryButton } from "@/components/auth/AuthControls";
import { AuthScaffold } from "@/components/auth/AuthScaffold";
import { AuthTitle } from "@/components/auth/AuthText";
import { OtpInput } from "@/components/auth/OtpInput";
import { useResendCountdown, useSubmit } from "@/components/onboarding/hooks";
import { NewPasswordFields } from "@/components/onboarding/NewPasswordFields";
import { InlineMessage, TextButton } from "@/components/onboarding/parts";
import { isEmail, isNewPasswordReady, MIN_CODE_LENGTH, normalizeEmail } from "@/components/onboarding/validation";
import { useAuth } from "@/contexts/AuthContext";
import { requestPasswordResetCode, setPasswordAndSignIn, verifyEmailCode } from "@/services/auth/onboardingService";

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const { refreshAdminState, session } = useAuth();
  const initialEmail = typeof params.email === "string" ? params.email : "";
  const [email, setEmail] = useState(initialEmail);
  const [sentTo, setSentTo] = useState(normalizeEmail(initialEmail));
  const [code, setCode] = useState("");
  const [codeAccepted, setCodeAccepted] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const { restart, secondsLeft } = useResendCountdown(!!initialEmail);
  const { busy, error, run, setError } = useSubmit();

  const normalizedEmail = normalizeEmail(email);
  const waiting = secondsLeft > 0 && normalizedEmail === sentTo;
  const ready = isEmail(email) && (codeAccepted || code.length >= MIN_CODE_LENGTH) && isNewPasswordReady(password, confirmPassword);
  const saving = busy && !resending;

  function submit() {
    if (!ready) return;
    void run(async () => {
      if (!codeAccepted) {
        await verifyEmailCode(normalizedEmail, code);
        setCodeAccepted(true);
        setNotice(null);
      }
      await setPasswordAndSignIn(normalizedEmail, password);
      await refreshAdminState();
      router.replace("/admin/quests");
    });
  }

  function resend() {
    void run(async () => {
      setResending(true);
      try {
        await requestPasswordResetCode(normalizedEmail);
        setSentTo(normalizedEmail);
        setCode("");
        setNotice("If that email belongs to an admin account, a new code is on its way.");
        restart();
      } finally {
        setResending(false);
      }
    });
  }

  return (
    <AuthScaffold>
      <AuthTitle subtitle="If that email belongs to an admin account, we've sent it a code. Enter it below and choose a new password.">
        {"Choose a new password"}
      </AuthTitle>
      <View style={styles.form}>
        <AuthInput
          autoComplete="email"
          editable={!busy && !codeAccepted}
          icon="mail-outline"
          keyboardType="email-address"
          label="Email address"
          onChangeText={(value) => { setEmail(value); setError(null); }}
          onSubmitEditing={submit}
          placeholder="you@example.com"
          value={email}
        />
        <View style={styles.code}>
          <OtpInput
            code={code}
            disabled={busy || codeAccepted}
            label="Code from your email"
            onChangeCode={(value) => { setCode(value); setError(null); }}
            onSubmit={submit}
          />
          {codeAccepted ? null : (
            <TextButton
              align="flex-end"
              disabled={busy || waiting || !isEmail(email)}
              loading={resending}
              onPress={resend}
              title={resending ? "Sending…" : waiting ? `Resend code in ${secondsLeft}s` : normalizedEmail === sentTo ? "Resend code" : "Send code"}
            />
          )}
        </View>
        <InlineMessage message={codeAccepted ? "Code accepted. Now save your new password." : notice} tone="info" />
        <NewPasswordFields
          confirmPassword={confirmPassword}
          disabled={busy}
          onChangeConfirmPassword={(value) => { setConfirmPassword(value); setError(null); }}
          onChangePassword={(value) => { setPassword(value); setError(null); }}
          onSubmit={submit}
          password={password}
        />
        <InlineMessage message={error} />
        <PrimaryButton disabled={!ready || busy} loading={saving} onPress={submit} title={saving ? "Saving…" : "Save and sign in"} />
        {session ? null : <TextButton disabled={busy} onPress={() => router.replace("/(auth)/login")} title="Back to sign in" tone="quiet" />}
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  form: { gap: 20 },
  code: { gap: 4 },
});
