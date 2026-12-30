const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
function load(file = 'App/motion/intro-haptic-score.ts', expo = { requireOptionalNativeModule: () => null }) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', code)(() => expo, module, module.exports);
  return module.exports;
}
const FILM_FRAMES = 1488;
const { introHapticScore, introHapticsFrom, introHapticPatterns, introHapticTaps } = load();
const { introBrightnessAt } = load('App/motion/intro-brightness.ts');
const end = (rumble) => rumble.points[rumble.points.length - 1][0];
test('every hit and buzz lies inside the film and inside the range Core Haptics accepts', () => {
  for (const { at, intensity, sharpness } of introHapticScore.hits) {
    assert.ok(at > 0 && at < FILM_FRAMES, `hit at ${at}`);
    assert.ok(intensity > 0 && intensity <= 1 && sharpness >= 0 && sharpness <= 1, `hit at ${at}`);
  }
  for (const { points, sharpness } of introHapticScore.rumbles) {
    assert.ok(points.length >= 2 && points.length <= 16);
    assert.ok(sharpness >= 0 && sharpness <= 1);
    points.forEach(([at, intensity], i) => {
      assert.ok(at > (i ? points[i - 1][0] : 0) && at < FILM_FRAMES, `buzz at ${at}`);
      assert.ok(intensity >= 0 && intensity <= 1, `buzz at ${at}`);
    });
  }
});
test('buzzes never overlap, because an intensity curve acts on its whole pattern', () => {
  const { rumbles } = introHapticScore;
  for (let i = 1; i < rumbles.length; i += 1) assert.ok(rumbles[i].points[0][0] >= end(rumbles[i - 1]), `buzz at ${rumbles[i].points[0][0]}`);
});
test('a buzz starts from nothing, never jumps and fades to nothing', () => {
  for (const { points } of introHapticScore.rumbles) {
    assert.equal(points[0][1], 0);
    assert.equal(points[points.length - 1][1], 0);
    points.forEach(([at, intensity], i) => assert.ok(!i || Math.abs(intensity - points[i - 1][1]) < 0.36, `jump at ${at}`));
  }
});
test('the phone is still most of the time', () => {
  const buzzing = introHapticScore.rumbles.reduce((sum, rumble) => sum + end(rumble) - rumble.points[0][0], 0);
  assert.ok(buzzing < FILM_FRAMES * 0.42, `${buzzing} frames`);
  assert.ok(introHapticScore.hits.length <= 12);
});
test('nothing vibrates between the lights going out and the first memory', () => {
  assert.equal(introHapticScore.hits.filter(({ at }) => at > 616 && at < 886).length, 0);
  assert.equal(introHapticScore.rumbles.filter((rumble) => end(rumble) > 616 && rumble.points[0][0] < 886).length, 0);
});
test('starting in the middle keeps the film time and picks up a running buzz where it is', () => {
  const from = 30;
  const { hits, rumbles } = introHapticsFrom(from);
  assert.ok(hits.every(({ at }) => at >= from * 30));
  assert.ok(rumbles.every((rumble) => rumble.points[0][0] >= from * 30));
  const [taps] = introHapticPatterns(from);
  const adventures = taps.Pattern.find(({ Event }) => Math.abs(Event.Time - (962 / 30 - from)) < 1e-9);
  assert.ok(adventures);
  const running = introHapticsFrom(940 / 30).rumbles[0];
  const whole = introHapticScore.rumbles.find((rumble) => rumble.points[0][0] === 896);
  assert.equal(running.points[0][0], 940);
  assert.ok(running.points[0][1] > whole.points[0][1] && running.points[0][1] < 1);
});
test('patterns and the taps for older app versions are in order and never in the past', () => {
  for (const from of [0, 0.04, 16.1, 31.5, 48, 49.5]) {
    for (const { Pattern } of introHapticPatterns(from)) {
      for (const item of Pattern) {
        const { Time, EventDuration, ParameterCurveControlPoints } = item.Event ?? item.ParameterCurve;
        assert.ok(Time >= 0);
        if (EventDuration !== undefined) assert.ok(EventDuration > 0);
        ParameterCurveControlPoints?.forEach((point, i, all) => assert.ok(point.Time >= (i ? all[i - 1].Time : 0)));
      }
    }
    introHapticTaps(from).forEach((tap, i, all) => assert.ok(tap.delay >= (i ? all[i - 1].delay : 0)));
  }
});
test('the brightness stays in range, never flashes and ends at the user\'s own level', () => {
  for (const own of [0, 0.1, 0.45, 1]) {
    let before = introBrightnessAt(0, own);
    assert.ok(Math.abs(before - own) < 1e-9);
    for (let frame = 1; frame <= FILM_FRAMES; frame += 1) {
      const now = introBrightnessAt(frame / 30, own);
      assert.ok(now >= 0 && now <= 1 && now <= own + 0.5 + 1e-9);
      assert.ok(Math.abs(now - before) < 0.05, `jump at ${frame}`);
      before = now;
    }
    assert.ok(Math.abs(before - own) < 1e-9);
  }
});
test('the brightness goes back to the user\'s level when the film stops, also if it stops before it could begin', async () => {
  const set = [];
  let read;
  const native = { getBrightnessAsync: () => new Promise((resolve) => { read = resolve; }), setBrightnessAsync: async (value) => { set.push(value); } };
  const { introBrightness } = load('App/motion/intro-brightness.ts', { requireOptionalNativeModule: () => native });
  const early = introBrightness.start(() => 32);
  introBrightness.stop();
  read(0.4);
  await early;
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.deepEqual(set, []);
  const running = introBrightness.start(() => 962 / 30);
  read(0.4);
  await running;
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.ok(set.at(-1) > 0.85);
  introBrightness.stop();
  assert.equal(set.at(-1), 0.4);
  const count = set.length;
  introBrightness.stop();
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(set.length, count);
});
