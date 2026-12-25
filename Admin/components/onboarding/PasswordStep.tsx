import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AuthInput, PasswordToggle, PrimaryButton } from "@/components/auth/AuthControls";
import { getCurrentPasswordErrorMessage, getOnboardingErrorMessage } from "@/components/onboarding/errors";
import { useSubmit } from "@/components/onboarding/hooks";
import { NewPasswordFields } from "@/components/onboarding/NewPasswordFields";
import { InlineMessage, StepHeader, TextButton } from "@/components/onboarding/parts";
import { isNewPasswordReady } from "@/components/onboarding/validation";
import { useAuth } from "@/contexts/AuthContext";
import { confirmCurrentPassword, setPasswordAndSignIn, syncOnboarding } from "@/services/auth/onboardingService";

export function PasswordStep({ email, existingAccount }: { email: string; existingAccount: boolean }) {
  const { refreshAdminState } = useAuth();
  const [useCurrent, setUseCurrent] = useState(existingAccount);
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const { busy, error, run, setError } = useSubmit(useCurrent ? getCurrentPasswordErrorMessage : getOnboardingErrorMessage);
  const ready = useCurrent ? currentPassword.length > 0 : isNewPasswordReady(password, confirmPassword);

  function submit() {
    if (!ready) return;
    void run(async () => {
      if (useCurrent) await confirmCurrentPassword(email, currentPassword);
      else await setPasswordAndSignIn(email, password);
      await refreshAdminState(await syncOnboarding());
    });
  }

  function switchMode() {
    setUseCurrent((current) => !current);
    setError(null);
    setVisible(false);
  }

  return (
    <>
      <StepHeader icon="lock-closed-outline" title={useCurrent ? "Confirm it's you" : "Set your password"}>
        {useCurrent
          ? "You already have a QuestLife account. Your admin access will use the same login."
          : "You'll use this with your email to sign in to the admin site."}
      </StepHeader>
      <View style={styles.form}>
        {useCurrent ? (
          <AuthInput
            autoComplete="current-password"
            editable={!busy}
            icon="lock-closed-outline"
            label="Confirm your current QuestLife password"
            onChangeText={(value) => { setCurrentPassword(value); setError(null); }}
            onSubmitEditing={submit}
            placeholder="Enter your password"
            rightElement={<PasswordToggle visible={visible} onPress={() => setVisible((current) => !current)} />}
            secureTextEntry={!visible}
            value={currentPassword}
          />
        ) : (
          <NewPasswordFields
            confirmPassword={confirmPassword}
            disabled={busy}
            onChangeConfirmPassword={(value) => { setConfirmPassword(value); setError(null); }}
            onChangePassword={(value) => { setPassword(value); setError(null); }}
            onSubmit={submit}
            password={password}
          />
        )}
        {existingAccount && !useCurrent ? (
          <InlineMessage message="A new password also changes your QuestLife app login and signs out your other devices." tone="info" />
        ) : null}
        <InlineMessage message={error} />
        <PrimaryButton disabled={!ready || busy} loading={busy} onPress={submit} title={busy ? (useCurrent ? "Checking…" : "Saving…") : "Continue"} />
        {existingAccount ? <TextButton disabled={busy} onPress={switchMode} title={useCurrent ? "Set a new password instead" : "Use my current password"} /> : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({ form: { gap: 20 } });
