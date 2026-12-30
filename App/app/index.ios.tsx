import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { Image, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OnboardingIntro } from "@/components/onboarding-intro.ios";
import { Pressable } from "@/components/raised-pressable";
import { T, themedStyles } from "@/components/theme";
import { haptic, Sheet, useResponsiveScreenLayout } from "@/components/ui";
import { useThemeKey } from "@/contexts/SettingsContext";
import { useReducedMotionPreference } from "@/hooks/useReducedMotionPreference";
import { getIntroEnabled } from "@/services/announcements/announcementService";

// The last frame of the intro film. The film ends on this picture, so the page is simply there when the film is over.
const welcomeArtwork = require("../assets/intro/welcome-night.jpg");
const ENTER_MS = 700;
const ENTER_STEP_MS = 160;

function useEntrance(progress: SharedValue<number>) {
  return useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * 18 }],
  }));
}

export default function OnboardingWelcomeScreen() {
  useThemeKey();
  const { skipIntro } = useLocalSearchParams<{ skipIntro?: string }>();
  const insets = useSafeAreaInsets();
  const { horizontalPadding } = useResponsiveScreenLayout();
  const reducedMotion = useReducedMotionPreference();
  const [introEnabled, setIntroEnabled] = useState<boolean | null>(skipIntro === "1" ? false : null);
  /** The page shows its words and buttons as soon as the intro starts to dissolve. */
  const [entered, setEntered] = useState(skipIntro === "1");
  const [introGone, setIntroGone] = useState(skipIntro === "1");
  const [firstName, setFirstName] = useState("");
  const [nameSheetVisible, setNameSheetVisible] = useState(false);
  const title = useSharedValue(0);
  const subtitle = useSharedValue(0);
  const actions = useSharedValue(0);
  const titleStyle = useEntrance(title);
  const subtitleStyle = useEntrance(subtitle);
  const actionsStyle = useEntrance(actions);

  const enter = useCallback(() => setEntered(true), []);
  const removeIntro = useCallback(() => setIntroGone(true), []);

  useEffect(() => {
    if (skipIntro === "1") return;
    let active = true;

    getIntroEnabled()
      .then((enabled) => {
        if (!active) return;
        setIntroEnabled(enabled);
        if (!enabled) {
          setEntered(true);
          setIntroGone(true);
        }
      })
      .catch(() => {
        // Preserve the existing intro if settings cannot be reached.
        if (active) setIntroEnabled(true);
      });

    return () => {
      active = false;
    };
  }, [skipIntro]);

  useEffect(() => {
    if (!entered) return;
    [title, subtitle, actions].forEach((progress, index) => {
      progress.set(reducedMotion ? 1 : withDelay(index * ENTER_STEP_MS, withTiming(1, { duration: ENTER_MS, easing: Easing.out(Easing.cubic) })));
    });
  }, [actions, entered, reducedMotion, subtitle, title]);

  function signIn() {
    haptic();
    router.push("/(auth)/login");
  }

  function getStarted() {
    haptic();
    setNameSheetVisible(true);
  }

  function continueWithFirstName() {
    const normalizedFirstName = firstName.trim();
    if (!normalizedFirstName) return;

    haptic();
    setNameSheetVisible(false);
    // Replace the welcome route with the next onboarding step so a previous
    // instance of the intro screen can never be resumed from the stack.
    router.replace({ pathname: "/onboarding/about-you", params: { firstName: normalizedFirstName } });
  }

  const pagePadding = { paddingLeft: insets.left + horizontalPadding, paddingRight: insets.right + horizontalPadding };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View accessibilityElementsHidden={!entered} pointerEvents={entered ? "auto" : "none"} style={StyleSheet.absoluteFill}>
        <Image accessible={false} fadeDuration={0} resizeMode="cover" source={welcomeArtwork} style={styles.artwork} />
        <View style={[styles.words, pagePadding, { paddingTop: insets.top + 44 }]}>
          <Animated.Text accessibilityRole="header" adjustsFontSizeToFit maxFontSizeMultiplier={1.15} numberOfLines={2} style={[styles.title, titleStyle]}>
            {"Welcome to\nQuestLife"}
          </Animated.Text>
          <Animated.Text maxFontSizeMultiplier={1.3} style={[styles.subtitle, subtitleStyle]}>
            Turn ordinary days into experiences worth remembering.
          </Animated.Text>
        </View>
        <Animated.View style={[styles.actions, pagePadding, { paddingBottom: Math.max(insets.bottom + 2, 10) }, actionsStyle]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Start my adventure" onPress={getStarted} style={({ pressed }) => [styles.getStartedAction, pressed && styles.actionPressed]}>
            <LinearGradient
              colors={["rgba(255,255,255,0.25)", "rgba(255,255,255,0.07)", "rgba(255,255,255,0)"]}
              locations={[0, 0.42, 0.72]}
              pointerEvents="none"
              style={styles.getStartedActionGloss}
            />
            <Text style={styles.getStartedActionText}>Start my Adventure</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Sign in" onPress={signIn} style={({ pressed }) => ({ alignSelf: "center", minHeight: 44, justifyContent: "center", opacity: pressed ? 0.65 : 1 })}>
            <Text style={styles.authPrompt}>Already have an account? <Text style={styles.signInText}>Sign In</Text></Text>
          </Pressable>
        </Animated.View>
      </View>
      {introGone ? null : introEnabled ? <OnboardingIntro onDone={removeIntro} onLeaving={enter} /> : <View style={styles.curtain} />}
      <Sheet
        visible={nameSheetVisible}
        onClose={() => setNameSheetVisible(false)}
        maxHeight="64%"
        expandOnKeyboard
      >
        <View style={styles.nameSheetContent}>
          <Text style={styles.nameSheetTitle}>What should we call you?</Text>
          <TextInput
            autoCapitalize="words"
            autoComplete="given-name"
            autoFocus
            onChangeText={setFirstName}
            onSubmitEditing={continueWithFirstName}
            placeholder="Your First name"
            placeholderTextColor={T.muted}
            returnKeyType="done"
            style={styles.nameInput}
            textContentType="givenName"
            value={firstName}
          />
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: !firstName.trim() }} disabled={!firstName.trim()} onPress={continueWithFirstName} style={({ pressed }) => [styles.nameContinueButton, !firstName.trim() && styles.nameContinueButtonDisabled, pressed && firstName.trim() ? styles.nameContinueButtonPressed : null]}><Text style={styles.nameContinueButtonText}>Continue</Text></Pressable>
        </View>
      </Sheet>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  root: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: "#000000",
  },
  curtain: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#000000",
  },
  artwork: {
    ...StyleSheet.absoluteFill,
    width: "100%",
    height: "100%",
  },
  words: {
    alignItems: "center",
    gap: 16,
  },
  title: {
    color: "#ffffff",
    fontFamily: "RubikBlack",
    fontSize: 48,
    lineHeight: 54,
    textAlign: "center",
  },
  subtitle: {
    maxWidth: 300,
    color: "#dbe7fb",
    fontFamily: "Rubik",
    fontSize: 18,
    lineHeight: 25,
    fontWeight: "700",
    textAlign: "center",
  },
  actions: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    gap: 10,
  },
  getStartedAction: {
    minHeight: 57,
    borderRadius: 19,
    backgroundColor: T.primaryButton,
    borderWidth: 1.25,
    borderColor: "rgba(255,255,255,0.4)",
    borderBottomWidth: 4,
    borderBottomColor: "#277dcc",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 12,
    overflow: "hidden",
  },
  getStartedActionGloss: {
    ...StyleSheet.absoluteFill,
    borderRadius: 17,
  },
  getStartedActionText: {
    color: T.onAccent,
    fontFamily: "Rubik",
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "700",
  },
  authPrompt: {
    color: T.onAccent,
    fontFamily: "Rubik",
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "700",
  },
  signInText: {
    fontFamily: "RubikBold",
    fontWeight: "900",
  },
  nameSheetContent: {
    gap: 24,
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  nameSheetTitle: {
    color: T.dark,
    fontFamily: "RubikBlack",
    fontSize: 25,
    lineHeight: 31,
    textAlign: "center",
  },
  nameInput: {
    minHeight: 58,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: "#4D9CFF",
    backgroundColor: "#EAF4FF",
    color: T.dark,
    fontFamily: "Rubik",
    fontSize: 16,
    fontWeight: "700",
    paddingHorizontal: 16,
  },
  nameContinueButton: {
    marginTop: 2,
    minHeight: 58,
    borderRadius: 20,
    backgroundColor: T.primaryButton,
    borderBottomWidth: 6,
    borderBottomColor: T.primaryButtonEdge,
    alignItems: "center",
    justifyContent: "center",
  },
  nameContinueButtonDisabled: {
    backgroundColor: T.border,
    borderBottomColor: T.border,
  },
  nameContinueButtonPressed: {
    transform: [{ translateY: 3 }],
  },
  nameContinueButtonText: {
    color: T.onAccent,
    fontFamily: "RubikBold",
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.55,
    textTransform: "uppercase",
  },
  actionPressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }],
  },
}));
