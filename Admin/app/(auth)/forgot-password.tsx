import { zodResolver } from "@hookform/resolvers/zod";
import { router } from "expo-router";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";

import { AuthInput, PrimaryButton } from "@/components/auth/AuthControls";
import { AuthScaffold } from "@/components/auth/AuthScaffold";
import { AuthTitle } from "@/components/auth/AuthText";
import { useSubmit } from "@/components/onboarding/hooks";
import { InlineMessage, LiveField, TextButton } from "@/components/onboarding/parts";
import { requestPasswordResetCode } from "@/services/auth/onboardingService";
import { ForgotPasswordForm, forgotPasswordSchema } from "@/validation/authSchemas";

export default function ForgotPasswordScreen() {
  const { busy, error, run } = useSubmit();
  const {
    control,
    formState: { errors, isValid },
    handleSubmit,
  } = useForm<ForgotPasswordForm>({
    defaultValues: { email: "" },
    mode: "onTouched",
    resolver: zodResolver(forgotPasswordSchema),
  });

  const submit = handleSubmit(({ email }) =>
    run(async () => {
      await requestPasswordResetCode(email);
      router.push({ pathname: "/reset-password", params: { email } });
    }),
  );

  return (
    <AuthScaffold>
      <AuthTitle subtitle="Enter your email. If it belongs to an admin account, we'll send a code to reset your password.">
        {"Reset your password"}
      </AuthTitle>
      <View style={styles.form}>
        <Controller
          control={control}
          name="email"
          render={({ field: { onBlur, onChange, value } }) => (
            <LiveField>
              <AuthInput
                autoComplete="email"
                editable={!busy}
                error={errors.email?.message}
                icon="mail-outline"
                keyboardType="email-address"
                label="Email address"
                onBlur={onBlur}
                onChangeText={onChange}
                onSubmitEditing={() => { void submit(); }}
                placeholder="you@example.com"
                textContentType="emailAddress"
                value={value}
              />
            </LiveField>
          )}
        />
        <InlineMessage message={error} />
        <PrimaryButton disabled={!isValid || busy} loading={busy} onPress={() => { void submit(); }} title={busy ? "Sending…" : "Send code"} />
        <TextButton disabled={busy} onPress={() => router.replace("/(auth)/login")} title="Back to sign in" tone="quiet" />
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({ form: { gap: 20 } });
