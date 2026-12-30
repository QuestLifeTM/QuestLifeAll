import { useEventListener } from "expo";
import { StatusBar } from "expo-status-bar";
import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { INTRO_RIPPLE_MS, IntroOpening, type IntroTap } from "./intro-opening.ios";
import { useReducedMotionPreference } from "@/hooks/useReducedMotionPreference";
import { playHaptic } from "@/motion/haptics";
import { introBrightness } from "@/motion/intro-brightness";
import { introHaptics } from "@/motion/intro-haptics";

const film = require("../assets/intro/questlife-intro.mp4");
/** Vibration and film may be this far apart, in seconds, before the vibration is started again at the right place. */
const HAPTIC_DRIFT_LIMIT = 0.05;
const LEAVE_MS = 450;
const SOUND_FADE_STEPS = 9;
const SKIP_FIRST_SHOWN_AFTER_MS = 2000;
const SKIP_VISIBLE_MS = 3000;

type OnboardingIntroProps = {
  /** The intro is gone and can be unmounted. */
  onDone: () => void;
  /** The intro starts to dissolve into the welcome page behind it. */
  onLeaving?: () => void;
};

/** The opening film: sparkles until the first tap, then the film with its sound, vibration and screen light. */
export function OnboardingIntro({ onDone, onLeaving }: OnboardingIntroProps) {
  const reducedMotion = useReducedMotionPreference();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const [tap, setTap] = useState<IntroTap | null>(null);
  const [openingVisible, setOpeningVisible] = useState(true);
  const [skipVisible, setSkipVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [filmRunning, setFilmRunning] = useState(false);
  const started = useRef(false);
  const left = useRef(false);
  const skipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const done = useRef(onDone);
  /** The film's time zero on the clock of performance.now(), as the running vibration sees it. */
  const hapticZero = useRef<number | null>(null);
  const opacity = useSharedValue(1);
  const skipOpacity = useSharedValue(0);
  const rootStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const skipStyle = useAnimatedStyle(() => ({ opacity: skipOpacity.get() }));
  const player = useVideoPlayer(film, (instance) => {
    instance.loop = false;
    instance.timeUpdateEventInterval = 1;
    // The film has to answer the finger. By default the player first waits until it trusts its buffer.
    instance.bufferOptions = { waitsToMinimizeStalling: false };
  });

  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    hapticZero.current = null;
    introHaptics.stop();
    introBrightness.stop();
    setLeaving(true);
    onLeaving?.();
  }, [onLeaving]);

  useEffect(() => {
    if (!leaving) return;
    const duration = reducedMotion ? 0 : LEAVE_MS;
    opacity.set(withTiming(0, { duration }));
    let step = 0;
    const sound = setInterval(() => {
      step += 1;
      player.volume = Math.max(0, 1 - step / SOUND_FADE_STEPS);
    }, LEAVE_MS / SOUND_FADE_STEPS);
    const timer = setTimeout(() => done.current(), duration + 50);
    return () => {
      clearInterval(sound);
      clearTimeout(timer);
    };
  }, [leaving, opacity, player, reducedMotion]);

  const startHaptics = useCallback(() => {
    if (left.current) return;
    const seconds = player.currentTime;
    hapticZero.current = performance.now() - seconds * 1000;
    introHaptics.start(seconds);
  }, [player]);

  useEventListener(player, "playToEnd", leave);
  useEventListener(player, "statusChange", ({ status }) => {
    // Never leave anyone in front of a black screen.
    if (status === "error") leave();
  });
  useEventListener(player, "playingChange", ({ isPlaying }) => {
    if (isPlaying) {
      if (left.current) return;
      setFilmRunning(true);
      startHaptics();
      void introBrightness.start(() => player.currentTime);
    } else {
      hapticZero.current = null;
      introHaptics.stop();
      introBrightness.stop();
    }
  });
  useEventListener(player, "timeUpdate", () => {
    if (hapticZero.current === null) return;
    const drift = (performance.now() - hapticZero.current) / 1000 - player.currentTime;
    if (Math.abs(drift) > HAPTIC_DRIFT_LIMIT) startHaptics();
  });

  useEffect(() => {
    introHaptics.prepare();
    const subscription = AppState.addEventListener("change", (state) => {
      if (left.current) return;
      if (!started.current) {
        if (state === "active") introHaptics.prepare();
        return;
      }
      if (state === "active") player.play();
      else {
        player.pause();
        // Not left to the player's own event: iOS may put the app to sleep before it arrives.
        introBrightness.stop();
      }
    });
    return () => {
      subscription.remove();
      introHaptics.release();
      introBrightness.stop();
    };
  }, [player]);

  useEffect(() => {
    // The film is fast cuts and flashes from start to end, there is no calm version of it.
    if (reducedMotion) leave();
  }, [leave, reducedMotion]);

  const showSkip = useCallback(() => {
    if (skipTimer.current) clearTimeout(skipTimer.current);
    setSkipVisible(true);
    skipOpacity.set(withTiming(1, { duration: 200 }));
    skipTimer.current = setTimeout(() => {
      setSkipVisible(false);
      skipOpacity.set(withTiming(0, { duration: 300 }));
    }, SKIP_VISIBLE_MS);
  }, [skipOpacity]);

  useEffect(() => {
    if (!tap) return;
    const timer = setTimeout(() => setOpeningVisible(false), INTRO_RIPPLE_MS);
    return () => clearTimeout(timer);
  }, [tap]);

  useEffect(() => {
    if (!filmRunning) return;
    const timer = setTimeout(showSkip, SKIP_FIRST_SHOWN_AFTER_MS);
    return () => {
      clearTimeout(timer);
      if (skipTimer.current) clearTimeout(skipTimer.current);
    };
  }, [filmRunning, showSkip]);

  function press(event: GestureResponderEvent) {
    if (started.current) {
      showSkip();
      return;
    }
    started.current = true;
    introHaptics.tap();
    player.play();
    setTap({ x: event.nativeEvent.pageX, y: event.nativeEvent.pageY });
  }

  function skip() {
    playHaptic("commit");
    leave();
  }

  return (
    <Animated.View pointerEvents={leaving ? "none" : "auto"} style={[styles.root, rootStyle]}>
      <StatusBar hidden={!leaving} style="light" />
      <VideoView
        allowsPictureInPicture={false}
        allowsVideoFrameAnalysis={false}
        // Filling an iPhone SE would cut into the words at the top and bottom of the film.
        contentFit={height / width > 2 ? "cover" : "contain"}
        nativeControls={false}
        player={player}
        style={StyleSheet.absoluteFill}
      />
      {openingVisible ? <IntroOpening tap={tap} /> : null}
      <Pressable
        accessibilityLabel={tap ? "Show the skip button" : "Tap to continue"}
        accessibilityRole="button"
        onPress={press}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View pointerEvents={skipVisible ? "box-none" : "none"} style={[styles.skipLayer, { top: insets.top + 4, right: insets.right + 14 }, skipStyle]}>
        <Pressable accessibilityLabel="Skip intro" accessibilityRole="button" onPress={skip} style={styles.skipTarget}>
          <View style={styles.skip}>
            <Text maxFontSizeMultiplier={1.3} style={styles.skipText}>Skip</Text>
          </View>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#000000",
  },
  skipLayer: {
    position: "absolute",
  },
  skipTarget: {
    minWidth: 64,
    minHeight: 44,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  skip: {
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderRadius: 999,
    // The film goes from black to white and back, so the word brings its own background.
    backgroundColor: "rgba(6,12,28,0.55)",
  },
  skipText: {
    color: "#ffffff",
    fontFamily: "RubikBold",
    fontSize: 14,
    lineHeight: 18,
  },
});
