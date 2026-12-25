import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, ReactNode, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View
} from "react-native";
import { radius, shadow, T } from "@/components/theme";
import { haptic } from "@/components/ui";

type IoniconName = ComponentProps<typeof Ionicons>["name"];

type AuthInputProps = TextInputProps & {
  icon: IoniconName;
  error?: string;
  label?: string;
  rightElement?: ReactNode;
};

export function AuthInput({ icon, error, label, rightElement, style, ...props }: AuthInputProps) {
  const [focused, setFocused] = useState(false);
  const inputLabel = label ?? props.placeholder;
  return (
    <View style={styles.inputWrap}>
      {inputLabel ? <Text style={styles.label}>{inputLabel}</Text> : null}
      <View style={[styles.inputShell, focused ? { borderColor: T.blue } : null, error ? styles.inputError : null]}>
        <Ionicons name={icon} size={17} color={error ? T.red : T.muted} />
        <TextInput
          placeholderTextColor={T.muted}
          selectionColor={T.blue}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.input, style]}
          {...props}
          accessibilityLabel={props.accessibilityLabel ?? inputLabel}
          onFocus={event => { setFocused(true); props.onFocus?.(event); }}
          onBlur={event => { setFocused(false); props.onBlur?.(event); }}
        />
        {rightElement ? <View style={styles.right}>{rightElement}</View> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

type PrimaryButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
};

export function PrimaryButton({ title, onPress, disabled, loading }: PrimaryButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        haptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.primaryButton,
        pressed && !disabled ? styles.pressed : null,
        disabled || loading ? styles.disabled : null
      ]}
    >
      {loading ? <ActivityIndicator color="#17131F" /> : null}
      <Text style={styles.primaryLabel}>{title}</Text>
    </Pressable>
  );
}

type OutlineButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  children?: ReactNode;
};

export function OutlineButton({ title, onPress, disabled, children }: OutlineButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        haptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.outlineButton,
        pressed && !disabled ? styles.pressed : null,
        disabled ? styles.disabled : null
      ]}
    >
      {children}
      <Text style={styles.outlineLabel}>{title}</Text>
    </Pressable>
  );
}

export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        haptic();
        onPress();
      }}
      hitSlop={10}
      style={styles.backButton}
    >
      <Ionicons name="arrow-back" color={T.dark} size={17} />
      <Text style={styles.backLabel}>Back</Text>
    </Pressable>
  );
}

export function Divider() {
  return (
    <View style={styles.divider}>
      <View style={styles.line} />
      <Text style={styles.dividerText}>or</Text>
      <View style={styles.line} />
    </View>
  );
}

export function PasswordToggle({ visible, onPress }: { visible: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel={visible ? "Hide password" : "Show password"}
      accessibilityRole="button"
      hitSlop={8}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
      onPress={() => {
        haptic();
        onPress();
      }}
    >
      <Ionicons color={T.muted} name={visible ? "eye-off-outline" : "eye-outline"} size={18} />
    </Pressable>
  );
}

export function GoogleIcon() {
  return (
    <View style={styles.googleIcon}>
      <Text style={styles.googleG}>G</Text>
    </View>
  );
}

export function AppleIcon() {
  return <Ionicons color={T.dark} name="logo-apple" size={20} />;
}

const styles = StyleSheet.create({
  inputWrap: {
    gap: 6
  },
  inputShell: {
    minHeight: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: T.border,
    backgroundColor: T.input,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    ...shadow
  },
  inputError: {
    borderColor: T.red,
    backgroundColor: "rgba(225,112,85,0.08)"
  },
  input: {
    flex: 1,
    color: T.dark,
    fontSize: 15,
    fontWeight: "400",
    minHeight: 50
  },
  right: {
    width: 44,
    alignItems: "center"
  },
  error: {
    color: T.red,
    fontSize: 12,
    fontWeight: "600",
    paddingHorizontal: 4
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 8,
    backgroundColor: T.blue,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10
  },
  label: {
    color: T.dark,
    fontSize: 12,
    fontWeight: "600",
    paddingHorizontal: 4
  },
  primaryLabel: {
    color: "#17131F",
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0
  },
  outlineButton: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: T.border,
    backgroundColor: T.input,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 12
  },
  outlineLabel: {
    color: T.dark,
    fontSize: 14,
    fontWeight: "600"
  },
  disabled: {
    opacity: 0.58
  },
  pressed: {
    opacity: 0.78
  },
  backButton: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 26
  },
  backLabel: {
    color: T.dark,
    fontSize: 14,
    fontWeight: "600"
  },
  divider: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: T.border
  },
  dividerText: {
    color: T.muted,
    fontSize: 12,
    fontWeight: "600"
  },
  googleIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: T.input,
    borderWidth: 1,
    borderColor: T.border,
    alignItems: "center",
    justifyContent: "center"
  },
  googleG: {
    color: "#4285F4",
    fontSize: 13,
    fontWeight: "600"
  }
});
