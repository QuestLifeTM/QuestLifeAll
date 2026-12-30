import { memo, useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from "react-native-reanimated";

const dotImage = require("../assets/intro/sparkle-dot.png");
const starImage = require("../assets/intro/sparkle-star.png");
const rippleImage = require("../assets/intro/ripple.png");

// Everything below is measured in the film's own picture (1080 wide, 30 frames a second), so the opening and the film
// that follows look like one piece on every iPhone.
const FILM = { width: 1080, height: 2336, fps: 30 };
const SPARKLE_COUNT = 130;
const MARGIN = 80;
const TAU = Math.PI * 2;
const RIPPLE = { start: 30, speed: 84, width: 170, bend: 40, crests: 5 };
/** Frames after the tap in which the ripple fades out. The film's first flash of light comes at frame 33. */
const RIPPLE_FADE = [23, 30] as const;
/** Where the crest sits in ripple.png, as part of half its size. */
const RIPPLE_IMAGE_RADIUS = 0.82;
const RIPPLE_IMAGE_SIZE = 640;
/** How long the opening stays over the film once it was tapped. */
export const INTRO_RIPPLE_MS = (RIPPLE_FADE[1] / FILM.fps) * 1000;

export type IntroTap = { x: number; y: number };

type Sparkle = {
  x: number;
  y: number;
  driftX: number;
  driftY: number;
  rhythm: number;
  twinkle: number;
  size: number;
  star: boolean;
};

function createSparkles(): Sparkle[] {
  return Array.from({ length: SPARKLE_COUNT }, () => {
    const near = Math.random();
    const star = Math.random() < 0.34;
    return {
      x: Math.random(),
      y: Math.random(),
      driftX: (Math.random() - 0.5) * 40 * (0.5 + near),
      driftY: -(10 + Math.random() * 34) * (0.5 + near),
      rhythm: Math.random(),
      twinkle: 1.3 + Math.random() * 3.4,
      size: star ? 34 + 34 * near * near : 13 + 13 * near * near,
      star,
    };
  });
}

function smooth(from: number, to: number, value: number) {
  "worklet";
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function wrap(value: number, room: number) {
  "worklet";
  return ((value % room) + room) % room;
}

function rippleForce(frames: number) {
  "worklet";
  return frames < 0 ? 0 : 1 - Math.min(1, Math.max(0, (frames - RIPPLE_FADE[0]) / (RIPPLE_FADE[1] - RIPPLE_FADE[0])));
}

/** How far the first crest has come. Far below zero while nobody has tapped. */
function rippleReach(frames: number) {
  "worklet";
  return frames < 0 ? -1e5 : RIPPLE.start + RIPPLE.speed * frames;
}

type Clock = {
  /** Seconds since the opening appeared. */
  time: SharedValue<number>;
  /** Frames since the tap, below zero before it. */
  frames: SharedValue<number>;
  tap: SharedValue<IntroTap>;
};

const SparkleView = memo(function SparkleView({ clock, height, scale, sparkle, width }: { clock: Clock; height: number; scale: number; sparkle: Sparkle; width: number }) {
  const size = sparkle.size * scale;
  const style = useAnimatedStyle(() => {
    const time = clock.time.get();
    const own = sparkle.rhythm * TAU;
    const roomX = width + MARGIN * 2;
    const roomY = height + MARGIN * 2;

    // A slow drift and two lazy circles. Whoever leaves the picture comes back in on the other side.
    let x = wrap(sparkle.x * roomX + sparkle.driftX * time + Math.sin(time * 0.55 + own) * 46 + Math.sin(time * 1.27 + own * 2.7) * 15, roomX) - MARGIN;
    let y = wrap(sparkle.y * roomY + sparkle.driftY * time + Math.cos(time * 0.48 + own * 1.7) * 52 + Math.sin(time * 1.09 + own * 3.1) * 16, roomY) - MARGIN;

    // Mostly calm, now and then a bright glint. They appear one after the other.
    const wave = 0.5 + 0.5 * Math.sin(time * sparkle.twinkle + own * 5);
    const glint = wave ** 8;
    const born = sparkle.rhythm * 1.5 + 0.15;
    let light = (0.24 + 0.42 * wave + glint) * smooth(born, born + 0.9, time);
    let grow = 0.7 + 0.55 * glint;

    // The ripple pushes them aside and lights them up, then they sink and go out.
    const frames = clock.frames.get();
    if (frames >= 0) {
      const tap = clock.tap.get();
      const reach = rippleReach(frames);
      const distance = Math.max(1, Math.hypot(x - tap.x, y - tap.y));
      const phase = (reach - distance) / RIPPLE.width;
      const swell = smooth(-0.3, 0.12, phase) * Math.exp(-Math.max(phase, 0) * 0.62) * rippleForce(frames);
      const push = (RIPPLE.bend * Math.exp(-reach / 2600) * Math.sin(TAU * phase) * swell) / distance;
      const crest = (0.5 + 0.5 * Math.cos(TAU * phase)) ** 6 * swell;
      const under = smooth(20, 620, reach - distance);
      x -= (x - tap.x) * push;
      y -= (y - tap.y) * push;
      light = (light + crest * 1.1) * (1 - under);
      grow *= 1 - 0.42 * under;
    }

    return {
      opacity: Math.min(1, light),
      transform: [{ translateX: x * scale - size / 2 }, { translateY: y * scale - size / 2 }, { scale: grow }],
    };
  });

  return <Animated.Image fadeDuration={0} source={sparkle.star ? starImage : dotImage} style={[styles.sprite, { width: size, height: size }, style]} />;
});

function RippleCrest({ clock, index, scale }: { clock: Clock; index: number; scale: number }) {
  const style = useAnimatedStyle(() => {
    const frames = clock.frames.get();
    const tap = clock.tap.get();
    const radius = rippleReach(frames) - index * RIPPLE.width;
    const visible = radius > 0 ? smooth(0, 60, radius) : 0;
    return {
      opacity: visible * Math.exp(-index * 0.62) * Math.exp(-rippleReach(Math.max(frames, 0)) / 2600) * rippleForce(frames),
      transform: [
        { translateX: tap.x * scale - RIPPLE_IMAGE_SIZE / 2 },
        { translateY: tap.y * scale - RIPPLE_IMAGE_SIZE / 2 },
        { scale: (Math.max(radius, 1) * scale) / ((RIPPLE_IMAGE_SIZE / 2) * RIPPLE_IMAGE_RADIUS) },
      ],
    };
  });

  return <Animated.Image fadeDuration={0} source={rippleImage} style={[styles.sprite, styles.ripple, style]} />;
}

function OpeningText({ clock, height, scale, width }: { clock: Clock; height: number; scale: number; width: number }) {
  const middle = height * 0.828;
  const style = useAnimatedStyle(() => {
    const time = clock.time.get();
    const frames = clock.frames.get();
    const tap = clock.tap.get();
    const under = frames < 0 ? 0 : smooth(20, 760, rippleReach(frames) - Math.hypot(width / 2 - tap.x, middle - tap.y));
    return { opacity: smooth(1.1, 2, time) * (0.86 + 0.14 * Math.cos((time - 2) * 1.9)) * (1 - under) * (frames < 0 ? 1 : rippleForce(frames)) };
  });

  return (
    <Animated.Text
      allowFontScaling={false}
      style={[styles.text, { top: middle * scale - 14, fontSize: 42 * scale, letterSpacing: 1.3 * scale }, style]}
    >
      tap to continue
    </Animated.Text>
  );
}

/** White sparkles floating on black, and the ripple that starts under the finger and takes them along. */
export function IntroOpening({ tap }: { tap: IntroTap | null }) {
  const window = useWindowDimensions();
  // The same crop as the film behind it, which fills the screen.
  const scale = Math.max(window.width / FILM.width, window.height / FILM.height);
  const width = window.width / scale;
  const height = window.height / scale;
  const sparkles = useMemo(createSparkles, []);
  const time = useSharedValue(0);
  const frames = useSharedValue(-1);
  const pending = useSharedValue(0);
  const tapAt = useSharedValue<IntroTap>({ x: 0, y: 0 });
  const clock = useMemo<Clock>(() => ({ time, frames, tap: tapAt }), [frames, tapAt, time]);
  const tapX = tap ? tap.x / scale : null;
  const tapY = tap ? tap.y / scale : null;

  useFrameCallback(({ timeSincePreviousFrame }) => {
    const seconds = Math.min(timeSincePreviousFrame ?? 0, 100) / 1000 + pending.get();
    if (tapX === null || tapY === null) {
      // Until the tap everything drifts slowly. 30 steps a second look the same and keep the phone cool.
      const wait = seconds < 0.03;
      pending.set(wait ? seconds : 0);
      if (!wait) time.set(time.get() + seconds);
      return;
    }
    pending.set(0);
    time.set(time.get() + seconds);
    if (frames.get() < 0) {
      tapAt.set({ x: tapX, y: tapY });
      frames.set(0);
    } else {
      frames.set(frames.get() + seconds * FILM.fps);
    }
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {tap ? Array.from({ length: RIPPLE.crests }, (_, index) => <RippleCrest key={index} clock={clock} index={index} scale={scale} />) : null}
      <OpeningText clock={clock} height={height} scale={scale} width={width} />
      {sparkles.map((sparkle, index) => <SparkleView key={index} clock={clock} height={height} scale={scale} sparkle={sparkle} width={width} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  sprite: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  ripple: {
    width: RIPPLE_IMAGE_SIZE,
    height: RIPPLE_IMAGE_SIZE,
  },
  text: {
    position: "absolute",
    left: 0,
    right: 0,
    lineHeight: 28,
    color: "#8c8c8a",
    // The film's own typeface, not the app's: the opening belongs to the film.
    fontFamily: "Helvetica Neue",
    textAlign: "center",
  },
});
