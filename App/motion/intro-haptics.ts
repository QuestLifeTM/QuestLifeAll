import * as Haptics from "expo-haptics";

import { hapticPattern } from "@/modules/haptic-pattern";
import { introHapticPatterns, introHapticTaps } from "@/motion/intro-haptic-score";
import { isHapticFeedbackEnabled } from "@/services/settings/settingsService";

const { Heavy, Light, Medium, Rigid, Soft } = Haptics.ImpactFeedbackStyle;
let timers: ReturnType<typeof setTimeout>[] = [];

function impact(style: Haptics.ImpactFeedbackStyle) {
  Haptics.impactAsync(style).catch(() => {});
}

function styleFor(intensity: number, sharpness: number) {
  if (intensity >= 0.8) return Heavy;
  if (sharpness >= 0.8) return Rigid;
  if (sharpness <= 0.1) return Soft;
  return intensity >= 0.5 ? Medium : Light;
}

/** The vibration of the opening film. It follows the film: start it where the film is, stop it when the film stops. */
export const introHaptics = {
  prepare() {
    if (isHapticFeedbackEnabled()) hapticPattern.prepare();
  },
  /** The finger on the opening screen. */
  tap() {
    if (isHapticFeedbackEnabled()) impact(Heavy);
  },
  start(seconds: number) {
    introHaptics.stop();
    if (!isHapticFeedbackEnabled()) return;
    if (hapticPattern.isAvailable) {
      hapticPattern.play(introHapticPatterns(seconds));
      return;
    }
    timers = introHapticTaps(seconds).map(({ delay, intensity, sharpness }) =>
      setTimeout(() => impact(styleFor(intensity, sharpness)), delay * 1000));
  },
  stop() {
    timers.forEach(clearTimeout);
    timers = [];
    hapticPattern.stop();
  },
  release() {
    introHaptics.stop();
    hapticPattern.release();
  },
};
