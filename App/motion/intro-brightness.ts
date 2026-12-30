import { requireOptionalNativeModule } from "expo";

type BrightnessModule = {
  getBrightnessAsync(): Promise<number>;
  setBrightnessAsync(value: number): Promise<void>;
};

// expo-brightness itself throws on import in app versions that were built without it.
const native = requireOptionalNativeModule<BrightnessModule>("ExpoBrightness");
const FPS = 30;
const UPDATE_MS = 50;
/** How far the screen may rise above the user's own level, and what is left of that level in the darkest moment. */
const RISE = 0.5;
const DARKEST = 0.45;

/**
 * [frame of the film, level]: 0 is the user's own brightness, 1 the full rise, -1 the darkest. Bright where the film is
 * alive, dark where life is boring. It follows whole scenes, never single cuts, so the screen glides and does not flash.
 */
const SCORE: [number, number][] = [
  [0, 0], [50, 0], [90, 1], [133, 0.7], [176, 0.9], [233, 0.3], [348, 0.6], [400, 0.3], [476, -0.2], [519, -0.5],
  [616, -0.7], [680, -1], [860, -1], [916, -0.3], [962, 1], [1139, 0.8], [1191, 1], [1262, 0.4], [1298, 0.7], [1348, 1],
  [1375, 0.5], [1420, 0.1], [1460, 0],
];

export function introBrightnessAt(seconds: number, own: number) {
  const frame = seconds * FPS;
  const next = SCORE.findIndex(([at]) => at > frame);
  let level = 0;
  if (next > 0) {
    const [fromAt, from] = SCORE[next - 1];
    const [toAt, to] = SCORE[next];
    const t = (frame - fromAt) / (toAt - fromAt);
    level = from + (to - from) * t * t * (3 - 2 * t);
  }
  return level >= 0 ? own + level * Math.min(RISE, 1 - own) : own * (1 + level * (1 - DARKEST));
}

let timer: ReturnType<typeof setInterval> | null = null;
let own: number | null = null;
let run = 0;

function set(value: number) {
  native?.setBrightnessAsync(value).catch(() => {});
}

/** The screen's light during the opening film. iOS keeps whatever an app sets, so every stop() puts the user's level back. */
export const introBrightness = {
  async start(getSeconds: () => number) {
    if (!native) return;
    introBrightness.stop();
    const current = ++run;
    try {
      const level = await native.getBrightnessAsync();
      if (current !== run) return;
      own = level;
    } catch {
      return;
    }
    const base = own;
    let shown = base;
    timer = setInterval(() => {
      const value = introBrightnessAt(getSeconds(), base);
      if (Math.abs(value - shown) < 0.004) return;
      shown = value;
      set(value);
    }, UPDATE_MS);
  },
  stop() {
    run += 1;
    if (timer) clearInterval(timer);
    timer = null;
    if (own !== null) set(own);
    own = null;
  },
};
