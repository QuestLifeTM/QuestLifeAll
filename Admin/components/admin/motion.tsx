import { PropsWithChildren, useEffect, useState } from "react";
import { AccessibilityInfo, Text, View } from "react-native";
import Animated, { cancelAnimation, Easing, FadeIn, FadeInUp, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { AdminTheme, motion } from "@/components/theme";

export function useReducedMotionPreference() {
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : true);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduced(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduced);
    const query = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const change = () => setReduced(!!query?.matches);
    query?.addEventListener("change", change);
    return () => { mounted = false; subscription.remove(); query?.removeEventListener("change", change); };
  }, []);
  return reduced;
}

export function MotionFrame({ children, delay = 0, motionKey, reducedMotion, style }: PropsWithChildren<{ delay?: number; motionKey: string; reducedMotion: boolean; style?: Record<string, unknown> }>) {
  return <Animated.View key={motionKey} entering={reducedMotion ? undefined : FadeInUp.duration(motion.enter).delay(delay).easing(Easing.bezier(0.23, 1, 0.32, 1)).reduceMotion(ReduceMotion.System)} style={style}>{children}</Animated.View>;
}

export function LoadingPanel({ label, reducedMotion, t }: { label: string; reducedMotion: boolean; t: AdminTheme }) {
  const opacity = useSharedValue(0.6);
  useEffect(() => {
    opacity.set(reducedMotion ? 0.7 : withRepeat(withSequence(withTiming(0.9, { duration: 700 }), withTiming(0.45, { duration: 700 })), -1));
    return () => cancelAnimation(opacity);
  }, [opacity, reducedMotion]);
  const pulse = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <View accessibilityLabel={label} accessibilityRole="progressbar" style={{ borderWidth: 1, borderColor: t.border, backgroundColor: t.card, borderRadius: 12, padding: 24, gap: 20 }}>
    <Text style={{ color: t.muted, fontSize: 14 }}>{label}</Text>
    <Animated.View style={[{ gap: 16 }, pulse]}>
      {["72%", "90%", "60%"].map((width, index) => <View key={index} style={{ height: 36, width: width as `${number}%`, backgroundColor: t.cardAlt, borderRadius: 6 }} />)}
    </Animated.View>
  </View>;
}
