import { StyleSheet, View } from "react-native";

import { AuthInput, PrimaryButton } from "@/components/auth/AuthControls";
import { useSubmit } from "@/components/onboarding/hooks";
import { InlineMessage, StepHeader } from "@/components/onboarding/parts";
import { formatInvitationCode, isEmail, isInvitationCodeComplete, normalizeEmail } from "@/components/onboarding/validation";
import { redeemInvitation } from "@/services/auth/onboardingService";

type InvitationStepProps = {
  code: string;
  email: string;
  onChangeCode: (code: string) => void;
  onChangeEmail: (email: string) => void;
  onRedeemed: (sent: boolean) => void;
};

export function InvitationStep({ code, email, onChangeCode, onChangeEmail, onRedeemed }: InvitationStepProps) {
  const { busy, error, run, setError } = useSubmit();
  const ready = isEmail(email) && isInvitationCodeComplete(code);

  function submit() {
    if (!ready) return;
    void run(async () => {
      const { sent } = await redeemInvitation(normalizeEmail(email), code);
      onRedeemed(sent);
    });
  }

  return (
    <>
      <StepHeader icon="ticket-outline" title="Accept your invitation">
        Enter the email you were invited with and the invitation code from your super admin.
      </StepHeader>
      <View style={styles.form}>
        <AuthInput
          autoComplete="email"
          editable={!busy}
          icon="mail-outline"
          keyboardType="email-address"
          label="Email address"
          onChangeText={(value) => { onChangeEmail(value); setError(null); }}
          onSubmitEditing={submit}
          placeholder="you@example.com"
          value={email}
        />
        <AuthInput
          autoCapitalize="characters"
          autoComplete="off"
          editable={!busy}
          icon="key-outline"
          label="Invitation code"
          onChangeText={(value) => { onChangeCode(formatInvitationCode(value)); setError(null); }}
          onSubmitEditing={submit}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          spellCheck={false}
          style={styles.code}
          value={code}
        />
        <InlineMessage message={error} />
        <PrimaryButton disabled={!ready || busy} loading={busy} onPress={submit} title={busy ? "Checking…" : "Continue"} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  form: { gap: 20 },
  code: { letterSpacing: 1, minWidth: 0 },
});
