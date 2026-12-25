import { Ionicons } from "@expo/vector-icons";
import { PropsWithChildren } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { AdminTheme } from "@/components/theme";

export type Theme = AdminTheme;
export type PillTone = { bg: string; border: string; text: string };

export const nova = {
  blue: "#99BDE7",
  blueSoft: "#E9F0F8",
  green: "#22c55e",
  greenText: "#49C99B",
  orange: "#D9AA70",
  red: "#F07882",
  violet: "#ABCEF5",
};

export function formatDate(value?: string | null) {
  if (!value) return "Not recorded";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export function Pill({ children, tone, t }: PropsWithChildren<{ tone?: PillTone; t: Theme }>) {
  return (
    <View
      style={{
        alignSelf: "flex-start",
        borderRadius: 999,
        borderWidth: 1,
        borderColor: tone?.border ?? t.border,
        backgroundColor: tone?.bg ?? t.cardAlt,
        paddingHorizontal: 12,
        paddingVertical: 6,
      }}
    >
      <Text style={{ color: tone?.text ?? t.muted, fontSize: 12, fontWeight: "600" }}>{children}</Text>
    </View>
  );
}

export function Panel({
  children,
  style,
  t,
}: PropsWithChildren<{ style?: Record<string, unknown>; t: Theme }>) {
  return (
    <View
      style={[
        {
          backgroundColor: t.card,
          borderColor: t.border,
          borderRadius: 12,
          borderWidth: 1,
          boxShadow: t.shadow,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Field({
  editable = true,
  label,
  maxLength,
  secureTextEntry,
  multiline,
  onChangeText,
  placeholder,
  t,
  value,
}: {
  editable?: boolean;
  label: string;
  maxLength?: number;
  secureTextEntry?: boolean;
  multiline?: boolean;
  onChangeText: (value: string) => void;
  placeholder?: string;
  t: Theme;
  value: string;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: t.faint, fontSize: 12, fontWeight: "600", letterSpacing: 0.2 }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        secureTextEntry={secureTextEntry}
        editable={editable}
        maxLength={maxLength}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={t.faint}
        value={value}
        style={{
          minHeight: multiline ? 120 : 46,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: t.border,
          backgroundColor: editable ? t.input : t.cardAlt,
          color: t.text,
          fontSize: 15,
          fontWeight: "600",
          paddingHorizontal: 14,
          paddingVertical: multiline ? 12 : 0,
          textAlignVertical: multiline ? "top" : "center",
        }}
      />
    </View>
  );
}

export function Segmented<TValue extends string>({
  options,
  renderLabel,
  t,
  value,
  onChange,
}: {
  options: readonly TValue[];
  renderLabel?: (value: TValue) => string;
  t: Theme;
  value: TValue;
  onChange: (value: TValue) => void;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((option) => {
        const active = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option)}
            style={{
              minHeight: 44,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 8,
              borderWidth: 1,
              borderColor: active ? nova.blue : t.border,
              backgroundColor: active ? t.active : t.card,
              paddingHorizontal: 13,
            }}
          >
            <Text style={{ color: active ? t.activeText : t.muted, fontSize: 13, fontWeight: "600" }}>
              {renderLabel ? renderLabel(option) : option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ActionButton({
  accessibilityLabel,
  danger,
  disabled,
  icon,
  label,
  onPress,
  secondary,
  t,
}: {
  accessibilityLabel?: string;
  danger?: boolean;
  disabled?: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  secondary?: boolean;
  t: Theme;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        gap: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: danger ? (t.mode === "dark" ? "rgba(248,113,113,0.52)" : "rgba(220,38,38,0.42)") : secondary ? t.border : t.accent,
        backgroundColor: disabled ? t.border : danger ? (t.mode === "dark" ? "rgba(127,29,29,0.34)" : "#fff1f2") : secondary ? t.card : t.accent,
        paddingHorizontal: 18,
        opacity: pressed ? 0.78 : 1,
      })}
    >
      <Ionicons name={icon} size={18} color={disabled ? t.muted : danger ? (t.mode === "dark" ? "#fecaca" : "#b91c1c") : secondary ? t.text : t.onAccent} />
      <Text style={{ color: disabled ? t.muted : danger ? (t.mode === "dark" ? "#fecaca" : "#b91c1c") : secondary ? t.text : t.onAccent, fontSize: 15, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}
