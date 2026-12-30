import type { HapticPattern } from "@/modules/haptic-pattern";

/**
 * The vibration that belongs to assets/intro/questlife-intro.mp4. All times are frames of that film (30 per second),
 * so a number here is the same number as in the film's edit. Change the film or its song and this list has to follow.
 */
const FPS = 30;
export type Hit = { at: number; intensity: number; sharpness: number };
/** One unbroken buzz that follows its points: [frame, intensity]. */
export type Rumble = { points: [number, number][]; sharpness: number };

type Score = { hits: Hit[]; rumbles: Rumble[] };

/** Core Haptics takes at most 16 points per curve. */
const CURVE_POINTS = 16;

/** Rounds the way between a few points off, so a buzz swells and fades and never jumps. */
function rounded(points: Rumble["points"]): Rumble["points"] {
  const start = points[0][0];
  const end = points[points.length - 1][0];
  const spare = CURVE_POINTS - points.length;
  const frames = new Set(points.map(([at]) => at));
  for (let k = 1; k <= spare; k += 1) frames.add(start + ((end - start) * k) / (spare + 1));
  return [...frames].sort((a, b) => a - b).map((frame) => {
    const next = Math.max(1, points.findIndex(([at]) => at >= frame));
    const [fromAt, from] = points[next - 1];
    const [toAt, to] = points[next];
    const t = (frame - fromAt) / (toAt - fromAt);
    return [frame, from + (to - from) * t * t * (3 - 2 * t)];
  });
}

/**
 * Few and long instead of many and short. The phone stays still most of the time, so that a buzz means something when it
 * comes: it swells into a transition or a key word, is fullest on it and fades away behind it. A short tap only marks the
 * moments that really land. Low sharpness is what makes a buzz feel round and soft.
 */
function compose(): Score {
  const hits: Hit[] = [];
  const rumbles: Rumble[] = [];
  const buzz = (sharpness: number, ...points: [number, number][]) => rumbles.push({ points: rounded(points), sharpness });
  const touch = (at: number, intensity: number, sharpness = 0.2) => hits.push({ at, intensity, sharpness });

  // Through the openings, up into the white water: "humans were"
  buzz(0.2, [54, 0], [89, 0.8], [114, 0]);
  touch(90, 0.8);
  // He falls and lands in MADE
  buzz(0.15, [146, 0], [175, 0.85], [202, 0]);
  touch(176, 0.85);
  // EXIST grows letter by letter
  buzz(0.25, [322, 0], [347, 0.55], [362, 0]);
  // The song gets stuck and drops into BORING: dull, and it runs out of strength
  buzz(0, [454, 0], [475, 0.7], [488, 0.4], [506, 0]);
  touch(476, 0.6, 0);
  // SAME THING, SAME THING: twice exactly the same. Then one flat buzz without any life for MORE OF THE SAME
  touch(519, 0.4, 0);
  touch(543.5, 0.4, 0);
  buzz(0, [570, 0], [580, 0.3], [592, 0.3], [612, 0]);
  // The lights go out. From here on nothing, until life comes back
  touch(616, 0.45, 0);
  // The long one: from nothing up to ADVENTURES
  buzz(0.3, [896, 0], [922, 0.2], [961, 1], [982, 0.5], [1006, 0]);
  touch(962, 1, 0.3);
  // THE COUCH
  touch(1162.3, 0.6);
  // He runs, jumps and dives in
  buzz(0.2, [1170, 0], [1190, 0.75], [1203, 0.25], [1212, 0.5], [1244, 0]);
  // Over to the two of them: TOGETHER
  buzz(0.1, [1282, 0], [1298, 0.45], [1318, 0]);
  // Over backwards into HAVE FUN
  buzz(0.3, [1326, 0], [1346, 0.6], [1364, 0]);
  touch(1348, 0.65, 0.4);
  // Up into the stars, on the song's last hit
  buzz(0.2, [1371, 0], [1391, 0.85], [1414, 0]);
  touch(1391.3, 0.8);
  // The camera comes down like a breath and settles on the welcome page
  buzz(0, [1416, 0], [1438, 0.28], [1466, 0]);

  return { hits, rumbles };
}

export const introHapticScore = compose();

function valueAt(points: Rumble["points"], frame: number) {
  const next = points.findIndex(([at]) => at >= frame);
  if (next <= 0) return points[next < 0 ? points.length - 1 : 0][1];
  const [fromAt, from] = points[next - 1];
  const [toAt, to] = points[next];
  return from + ((to - from) * (frame - fromAt)) / (toAt - fromAt);
}

/** The score from `seconds` into the film on: what is over is left out, a buzz that is under way goes on from there. */
export function introHapticsFrom(seconds: number): Score {
  const frame = seconds * FPS;
  return {
    hits: introHapticScore.hits.filter((hit) => hit.at >= frame),
    rumbles: introHapticScore.rumbles
      .filter(({ points }) => points[points.length - 1][0] > frame + 1)
      .map(({ points, sharpness }) => ({
        points: points[0][0] >= frame ? points : [[frame, valueAt(points, frame)], ...points.filter(([at]) => at > frame)] as Rumble["points"],
        sharpness,
      })),
  };
}

/**
 * The same as two Core Haptics patterns that start together. The buzzes have their own pattern because an intensity
 * curve acts on everything in its pattern, and the hits must keep their strength.
 */
export function introHapticPatterns(seconds: number): HapticPattern[] {
  const { hits, rumbles } = introHapticsFrom(seconds);
  const time = (frame: number) => Math.max(0, frame / FPS - seconds);
  const patterns: HapticPattern[] = [
    {
      Version: 1,
      Pattern: hits.map(({ at, intensity, sharpness }) => ({
        Event: {
          Time: time(at),
          EventType: "HapticTransient",
          EventParameters: [
            { ParameterID: "HapticIntensity", ParameterValue: intensity },
            { ParameterID: "HapticSharpness", ParameterValue: sharpness },
          ],
        },
      })),
    },
    {
      Version: 1,
      Pattern: rumbles.flatMap(({ points, sharpness }) => {
        const start = time(points[0][0]);
        return [
          {
            Event: {
              Time: start,
              EventType: "HapticContinuous",
              EventDuration: time(points[points.length - 1][0]) - start,
              EventParameters: [
                { ParameterID: "HapticIntensity", ParameterValue: 1 },
                { ParameterID: "HapticSharpness", ParameterValue: sharpness },
              ],
            },
          },
          {
            ParameterCurve: {
              ParameterID: "HapticIntensityControl",
              Time: start,
              ParameterCurveControlPoints: points.map(([at, intensity]) => ({ Time: time(at) - start, ParameterValue: intensity })),
            },
          },
        ];
      }),
    },
  ];
  return patterns.filter(({ Pattern }) => Pattern.length > 0);
}

/** For app versions without the native module: the hits, and each buzz as a dense row of soft taps, the closest they can get. */
export function introHapticTaps(seconds: number) {
  const { hits, rumbles } = introHapticsFrom(seconds);
  const rows = rumbles.flatMap(({ points }) => {
    const taps: Hit[] = [];
    for (let at = points[0][0]; at < points[points.length - 1][0]; at += 1.5) {
      const intensity = valueAt(points, at);
      if (intensity > 0.25) taps.push({ at, intensity: intensity * 0.6, sharpness: 0 });
    }
    return taps;
  });
  return [...hits, ...rows]
    .map(({ at, intensity, sharpness }) => ({ delay: at / FPS - seconds, intensity, sharpness }))
    .sort((a, b) => a.delay - b.delay);
}
