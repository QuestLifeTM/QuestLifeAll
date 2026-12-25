import { Ionicons } from "@expo/vector-icons";
import { ComponentProps, PropsWithChildren, ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { radius, T } from "@/components/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

export function StepHeader({ children, icon, title }: { children: ReactNode; icon: IconName; title: string }) {
  return (
    <View style={styles.header}>
      <View style={styles.icon}><Ionicons name={icon} size={20} color={T.blue} /></View>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Text style={styles.body}>{children}</Text>
    </View>
  );
}

/** Stays mounted while empty, because screen readers only announce changes inside an existing live region. */
export function InlineMessage({ children, message, tone = "error" }: PropsWithChildren<{ message?: string | null; tone?: "error" | "info" }>) {
  const color = tone === "error" ? T.red : T.muted;
  return (
    <View accessibilityLiveRegion={tone === "error" ? "assertive" : "polite"} style={message ? styles.message : styles.emptyMessage}>
      {message ? (
        <>
          <Ionicons name={tone === "error" ? "alert-circle-outline" : "information-circle-outline"} size={17} color={color} style={styles.messageIcon} />
          <View style={styles.messageBody}>
            <Text style={[styles.messageText, { color }]}>{message}</Text>
            {children}
          </View>
        </>
      ) : null}
    </View>
  );
}

export function LiveField({ children }: PropsWithChildren) {
  return <View accessibilityLiveRegion="polite">{children}</View>;
}

type TextButtonProps = {
  align?: "center" | "flex-start" | "flex-end";
  disabled?: boolean;
  loading?: boolean;
  onPress: () => void;
  title: string;
  tone?: "accent" | "quiet";
};

export function TextButton({ align = "center", disabled, loading, onPress, title, tone = "accent" }: TextButtonProps) {
  const inactive = !!(disabled || loading);
  const color = inactive || tone === "quiet" ? T.muted : T.blue;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: !!loading, disabled: inactive }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.textButton, { alignSelf: align, opacity: pressed ? 0.7 : 1 }]}
    >
      {loading ? <ActivityIndicator color={T.muted} size="small" /> : null}
      <Text style={[styles.textButtonLabel, { color }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { gap: 12 },
  icon: { width: 44, height: 44, borderRadius: radius.lg, backgroundColor: T.pill, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  title: { color: T.dark, fontSize: 28, fontWeight: "600", letterSpacing: -0.8 },
  body: { color: T.muted, fontSize: 14, lineHeight: 22 },
  message: { flexDirection: "row", gap: 8, paddingHorizontal: 4 },
  emptyMessage: { position: "absolute" },
  messageIcon: { marginTop: 1 },
  messageBody: { flex: 1, gap: 2 },
  messageText: { fontSize: 13, lineHeight: 20 },
  textButton: { minHeight: 44, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  textButtonLabel: { fontSize: 13, fontWeight: "500", textAlign: "center" },
});
