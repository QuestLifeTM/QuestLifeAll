import { requireOptionalNativeModule } from "expo";

/** Apple's AHAP layout, limited to what QuestLife uses. */
export type HapticPattern = {
  Version: 1;
  Pattern: (
    | { Event: { Time: number; EventType: "HapticTransient" | "HapticContinuous"; EventDuration?: number; EventParameters: { ParameterID: "HapticIntensity" | "HapticSharpness"; ParameterValue: number }[] } }
    | { ParameterCurve: { ParameterID: "HapticIntensityControl" | "HapticSharpnessControl"; Time: number; ParameterCurveControlPoints: { Time: number; ParameterValue: number }[] } }
  )[];
};

type HapticPatternNativeModule = {
  isSupported: boolean;
  prepare(): Promise<void>;
  play(patterns: HapticPattern[]): Promise<void>;
  stop(): Promise<void>;
  release(): Promise<void>;
};

// Missing in app versions that were built before this module existed.
const native = requireOptionalNativeModule<HapticPatternNativeModule>("HapticPattern");
const usable = native?.isSupported ? native : null;
const ignore = () => {};

/** Vibration only supports what is on screen, so a failure is never reported to the caller. */
export const hapticPattern = {
  isAvailable: usable !== null,
  prepare: () => void usable?.prepare().catch(ignore),
  /** Plays the patterns together, from now on. Replaces what is playing. */
  play: (patterns: HapticPattern[]) => void usable?.play(patterns).catch(ignore),
  stop: () => void usable?.stop().catch(ignore),
  release: () => void usable?.release().catch(ignore),
};
