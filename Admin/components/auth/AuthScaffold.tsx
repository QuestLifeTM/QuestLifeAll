import { PropsWithChildren } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { radius, shadow, T } from "@/components/theme";
import { MotionFrame, useReducedMotionPreference } from "@/components/admin/motion";
import { AmbientGlow } from "@/components/ui";

export function AuthScaffold({ children }: PropsWithChildren) {
  const reducedMotion = useReducedMotionPreference();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 380;

  return (
    <View style={styles.root}>
      <AmbientGlow />
      <View style={styles.warmGlow} pointerEvents="none" />
      <KeyboardAvoidingView behavior={Platform.select({ ios: "padding", android: undefined })} style={styles.keyboard}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: Math.max(insets.top + 16, 28),
              paddingBottom: Math.max(insets.bottom + 24, 36),
              paddingHorizontal: compact ? 14 : 22,
            }
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <MotionFrame motionKey="auth" reducedMotion={reducedMotion} style={{ width: "100%", maxWidth: 460, alignSelf: "center" }}><View style={[styles.card, compact ? styles.cardCompact : null]}>{children}</View></MotionFrame>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: T.bg,
    overflow: "hidden",
  },
  keyboard: {
    flex: 1
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
  },
  card: {
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    borderWidth: 1,
    borderColor: T.border,
    borderRadius: radius.xl,
    backgroundColor: T.surface,
    paddingHorizontal: 32,
    paddingVertical: 32,
    ...shadow
  },
  cardCompact: {
    borderRadius: radius.md,
    paddingHorizontal: 18,
    paddingVertical: 22,
  },
  warmGlow: {
    position: "absolute",
    left: -80,
    bottom: -80,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "rgba(171,206,245,0.03)"
  }
});
