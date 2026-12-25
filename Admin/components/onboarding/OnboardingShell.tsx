import { PropsWithChildren, ReactNode } from "react";
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { MotionFrame, useReducedMotionPreference } from "@/components/admin/motion";
import { ProgressBar, ProgressList } from "@/components/onboarding/OnboardingProgress";
import { radius, T } from "@/components/theme";

type OnboardingShellProps = PropsWithChildren<{
  current: number;
  footer?: ReactNode;
  motionKey: string;
}>;

export function OnboardingShell({ children, current, footer, motionKey }: OnboardingShellProps) {
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotionPreference();
  const wide = width >= 980;
  const compact = width < 560;

  return (
    <View style={styles.root}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { padding: compact ? 20 : 48 }]}>
        <View style={[styles.columns, wide ? styles.columnsWide : null]}>
          <View style={[styles.intro, wide ? styles.half : styles.introNarrow]}>
            <View style={styles.brand}>
              <Image source={require("../../assets/questlife-favicon.png")} accessibilityLabel="QuestLife logo" style={styles.logo} />
              <Text style={styles.brandText}>QuestLife <Text style={styles.brandSuffix}>/ Admin</Text></Text>
            </View>
            {wide ? (
              <>
                <View style={styles.pitch}>
                  <Text style={styles.eyebrow}>YOUR INVITATION</Text>
                  <Text style={styles.headline}>Four steps.{"\n"}Then you're in.</Text>
                  <Text style={styles.lead}>Your progress is saved as you go. Leave whenever you need to and pick up where you left off.</Text>
                </View>
                <ProgressList current={current} />
              </>
            ) : null}
          </View>
          <View style={[styles.card, wide ? styles.half : null, { padding: compact ? 24 : 36 }]}>
            {wide ? null : <ProgressBar current={current} reducedMotion={reducedMotion} />}
            <MotionFrame motionKey={motionKey} reducedMotion={reducedMotion} style={styles.step}>{children}</MotionFrame>
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg },
  content: { flexGrow: 1, justifyContent: "center" },
  columns: { width: "100%", maxWidth: 1120, alignSelf: "center", gap: 32 },
  columnsWide: { flexDirection: "row", alignItems: "center", gap: 96 },
  half: { flex: 1 },
  intro: { gap: 48 },
  introNarrow: { width: "100%", maxWidth: 460, alignSelf: "center" },
  brand: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 40, height: 40, borderRadius: radius.lg },
  brandText: { color: T.dark, fontSize: 20, fontWeight: "600", letterSpacing: -0.6 },
  brandSuffix: { color: T.muted, fontWeight: "400" },
  pitch: { gap: 20 },
  eyebrow: { color: T.muted, fontSize: 11, letterSpacing: 2 },
  headline: { color: T.dark, fontSize: 52, lineHeight: 58, fontWeight: "500", letterSpacing: -2 },
  lead: { color: T.muted, fontSize: 16, lineHeight: 26, maxWidth: 380 },
  card: { width: "100%", maxWidth: 460, alignSelf: "center", backgroundColor: T.surface, borderWidth: 1, borderColor: T.border, borderRadius: radius.xl, gap: 28 },
  step: { gap: 28 },
  footer: { borderTopWidth: 1, borderTopColor: T.border, paddingTop: 12 },
});
