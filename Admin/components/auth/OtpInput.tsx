import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { radius, T } from "@/components/theme";

const MAX_LENGTH = 8;

type OtpInputProps = {
  autoFocus?: boolean;
  code: string;
  disabled?: boolean;
  error?: string | null;
  label?: string;
  onChangeCode: (code: string) => void;
  onSubmit?: () => void;
};

export function OtpInput({ autoFocus, code, disabled, error, label = "Verification code", onChangeCode, onSubmit }: OtpInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      {/* No maxLength: browsers would cut a pasted "123 456" before the spaces are removed. */}
      <TextInput
        accessibilityHint="Enter the 6 to 8 digit code from your email"
        accessibilityLabel={label}
        autoComplete="one-time-code"
        autoFocus={autoFocus}
        editable={!disabled}
        inputMode="numeric"
        onBlur={() => setFocused(false)}
        onChangeText={(value) => onChangeCode(value.replace(/\D/g, "").slice(0, MAX_LENGTH))}
        onFocus={() => setFocused(true)}
        onSubmitEditing={onSubmit}
        placeholder="Enter your code"
        placeholderTextColor={T.muted}
        selectionColor={T.blue}
        style={[
          styles.input,
          code ? styles.filled : null,
          focused ? styles.focused : null,
          error ? styles.invalid : null,
          disabled ? styles.disabled : null,
        ]}
        textContentType="oneTimeCode"
        value={code}
      />
      <View accessibilityLiveRegion="assertive" style={error ? null : styles.noError}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { color: T.dark, fontSize: 12, fontWeight: "600", paddingHorizontal: 4 },
  input: {
    backgroundColor: T.input,
    borderColor: T.border,
    borderRadius: radius.md,
    borderWidth: 1,
    color: T.dark,
    fontSize: 15,
    minHeight: 60,
    paddingHorizontal: 14,
    textAlign: "center",
    width: "100%",
  },
  filled: { fontSize: 24, fontVariant: ["tabular-nums"], fontWeight: "600", letterSpacing: 8 },
  focused: { borderColor: T.blue },
  invalid: { borderColor: T.red },
  disabled: { opacity: 0.58 },
  error: { color: T.red, fontSize: 13, lineHeight: 20, paddingHorizontal: 4 },
  noError: { position: "absolute" },
});
