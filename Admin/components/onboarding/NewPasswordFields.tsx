import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AuthInput, PasswordToggle } from "@/components/auth/AuthControls";
import { PasswordStrength } from "@/components/auth/PasswordStrength";
import { LiveField } from "@/components/onboarding/parts";

type NewPasswordFieldsProps = {
  confirmPassword: string;
  disabled?: boolean;
  onChangeConfirmPassword: (value: string) => void;
  onChangePassword: (value: string) => void;
  onSubmit: () => void;
  password: string;
};

export function NewPasswordFields({ confirmPassword, disabled, onChangeConfirmPassword, onChangePassword, onSubmit, password }: NewPasswordFieldsProps) {
  const [visible, setVisible] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const mismatch = confirmPassword.length > 0 && confirmPassword !== password && (confirmTouched || confirmPassword.length >= password.length);

  return (
    <View style={styles.fields}>
      <AuthInput
        autoComplete="new-password"
        editable={!disabled}
        icon="lock-closed-outline"
        label="New password"
        onChangeText={onChangePassword}
        onSubmitEditing={onSubmit}
        placeholder="At least 12 characters"
        rightElement={<PasswordToggle visible={visible} onPress={() => setVisible((current) => !current)} />}
        secureTextEntry={!visible}
        value={password}
      />
      <PasswordStrength password={password} />
      <LiveField>
        <AuthInput
          autoComplete="new-password"
          editable={!disabled}
          error={mismatch ? "Passwords do not match." : undefined}
          icon="shield-checkmark-outline"
          label="Confirm new password"
          onBlur={() => setConfirmTouched(true)}
          onChangeText={onChangeConfirmPassword}
          onSubmitEditing={onSubmit}
          placeholder="Repeat your password"
          secureTextEntry={!visible}
          value={confirmPassword}
        />
      </LiveField>
    </View>
  );
}

const styles = StyleSheet.create({ fields: { gap: 20 } });
