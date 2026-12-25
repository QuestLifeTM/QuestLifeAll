import { Ionicons } from "@expo/vector-icons";
import { useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { radius, T } from "@/components/theme";

const STEPS = [
  { title: "Verify email", detail: "Confirm the invitation reached you." },
  { title: "Set your password", detail: "Keep your workspace secure." },
  { title: "Your profile", detail: "Let your team know who you are." },
  { title: "Finish", detail: "Review the details and step inside." },
];

/** `current` is the step in progress. Pass STEP_COUNT once every step is done. */
export const STEP_COUNT = STEPS.length;

export function ProgressList({ current }: { current: number }) {
  return (
    <View style={styles.list}>
      {STEPS.map((step, index) => {
        const status = index < current ? "done" : index === current ? "current step" : "upcoming";
        const active = index === current;
        return (
          <View key={step.title} accessible accessibilityLabel={`Step ${index + 1}, ${step.title}, ${status}`} style={styles.item}>
            <View style={[styles.marker, active ? styles.markerActive : null]}>
              {status === "done"
                ? <Ionicons name="checkmark" size={16} color={T.blue} />
                : <Text style={[styles.number, active ? styles.numberActive : null]}>{`0${index + 1}`}</Text>}
            </View>
            <View style={[styles.copy, status === "upcoming" ? styles.upcoming : null]}>
              <Text style={[styles.title, status === "current step" ? null : styles.titleMuted]}>{step.title}</Text>
              <Text style={styles.detail}>{step.detail}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

export function ProgressBar({ current, reducedMotion }: { current: number; reducedMotion: boolean }) {
  const step = Math.min(current + 1, STEP_COUNT);
  const progress = useSharedValue(current / STEP_COUNT);

  useEffect(() => {
    const target = step / STEP_COUNT;
    progress.set(reducedMotion ? target : withTiming(target, { duration: 420, easing: Easing.bezier(0.23, 1, 0.32, 1) }));
  }, [progress, reducedMotion, step]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  return (
    <View style={styles.bar}>
      <View style={styles.barLabels}>
        <Text style={styles.barStep}>{current >= STEP_COUNT ? "All steps done" : `Step ${step} of ${STEP_COUNT}`}</Text>
        <Text style={styles.barTitle}>{STEPS[step - 1].title}</Text>
      </View>
      <View accessibilityLabel="Setup progress" accessibilityRole="progressbar" aria-valuemax={STEP_COUNT} aria-valuemin={0} aria-valuenow={step} style={styles.track}>
        <Animated.View style={[styles.fill, fill]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderTopWidth: 1, borderTopColor: T.border, paddingTop: 28, gap: 20 },
  item: { flexDirection: "row", gap: 16, alignItems: "center" },
  marker: { width: 36, height: 36, borderRadius: radius.md, borderWidth: 1, borderColor: T.border, alignItems: "center", justifyContent: "center" },
  markerActive: { borderColor: T.blue, backgroundColor: T.pill },
  number: { color: T.muted, fontSize: 12 },
  numberActive: { color: T.blue, fontWeight: "600" },
  copy: { flex: 1, gap: 4 },
  upcoming: { opacity: 0.7 },
  title: { color: T.dark, fontSize: 14, fontWeight: "500" },
  titleMuted: { color: T.muted },
  detail: { color: T.muted, fontSize: 13 },
  bar: { gap: 10 },
  barLabels: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  barStep: { color: T.dark, fontSize: 12, fontWeight: "600" },
  barTitle: { color: T.muted, fontSize: 12 },
  track: { height: 3, borderRadius: 2, backgroundColor: T.border, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 2, backgroundColor: T.blue },
});
