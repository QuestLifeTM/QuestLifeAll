import { Pressable } from "@/components/raised-pressable";
import { useEffect, useState } from "react";
import { AppState, ScrollView, Text, View } from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";
import Animated, { FadeIn, ZoomIn, LinearTransition, useSharedValue, useAnimatedStyle, withSequence, withTiming, cancelAnimation } from "react-native-reanimated";
import { T } from "./theme";
import { MoodForm } from "./journal-mood-check-in.ios";
import { QuestNotification, QuestSectionPlaceholder, QuestVideoMoment } from "./quest-activity-ui.ios";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveQuest } from "@/contexts/ActiveQuestContext";
import { useActiveQuestElapsedDuration } from "@/hooks/useElapsedTime";
import { useReducedMotionPreference } from "@/hooks/useReducedMotionPreference";
import { availablePrompts, journeyElapsedMs, emptyJourney, type QuestJourney, type JourneyEvent, type QuestPrompt } from "@/services/active-quest/journey-model";
import { dismissJourneyPrompt } from "@/services/active-quest/local-store.ios";
import { saveJourneyEvent, syncQuestJourney, fetchCompletedQuestJourney } from "@/services/active-quest/journey.ios";
import { toLocalDateKey } from "@/services/journal/journalService";

const labels = { sad: "Low", neutral: "Okay", happy: "Good" };
const ranks = { sad: 0, neutral: 1, happy: 2 };
const card = { padding: 18, borderRadius: 24, borderWidth: 1.5, borderColor: T.border, backgroundColor: T.white, gap: 12 } as const;

export function QuestMoodGraph({ events }: { events: JourneyEvent[] }) {
  const moods = events.filter(e => e.kind === "mood" && e.mood).sort((a, b) => a.activeElapsedMs - b.activeElapsedMs);
  const [selected, setSelected] = useState<string | null>(null);
  if (!moods.length) return null;
  const maximum = Math.max(600_000, moods.at(-1)!.activeElapsedMs);
  const x = (e: JourneyEvent) => 56 + e.activeElapsedMs / maximum * 244;
  const y = (e: JourneyEvent) => 110 - ranks[e.mood!] * 44;
  const focused = moods.find(e => e.id === selected) ?? moods.at(-1)!;
  return <View style={card}>
    <Text style={{ color: T.dark, fontFamily: "RubikBold", fontSize: 18 }}>Your mood journey</Text>
    <View style={{ width: "100%", aspectRatio: 320 / 145 }}>
      <Svg width="100%" height="100%" viewBox="0 0 320 145" accessible={false}>
        {[22, 66, 110].map(row => <Line key={row} x1={56} x2={305} y1={row} y2={row} stroke={T.border} strokeDasharray="3 5" />)}
        <Polyline points={moods.map(e => `${x(e)},${y(e)}`).join(" ")} fill="none" stroke="#8B79B6" strokeWidth={2.5} />
        {moods.map(e => <Circle key={e.id} cx={x(e)} cy={y(e)} r={e.id === focused.id ? 7 : 5} fill={e.mood === "sad" ? "#FF856F" : e.mood === "neutral" ? "#F7CA55" : "#C9E47B"} stroke="#302358" strokeWidth={1.5} />)}
      </Svg>
      <View pointerEvents="none" style={{ position: "absolute", top: "8%", bottom: "22%", left: 0, justifyContent: "space-between" }}>{["Good", "Okay", "Low"].map(label => <Text key={label} style={{ color: T.muted, fontFamily: "Rubik", fontSize: 11 }}>{label}</Text>)}</View>
    </View>
    <Text accessibilityLiveRegion="polite" style={{ color: T.dark, fontFamily: "Rubik" }}>{labels[focused.mood!]} · {focused.activeElapsedMs === 0 ? "At the start" : `${Math.floor(focused.activeElapsedMs / 60000)} active minutes`}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {moods.map(e => <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`${labels[e.mood!]} at ${Math.floor(e.activeElapsedMs / 60000)} active minutes`} accessibilityState={{ selected: focused.id === e.id }} onPress={() => setSelected(e.id)} style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 16, justifyContent: "center", backgroundColor: focused.id === e.id ? "#E5DEFF" : T.raised }}><Text style={{ color: "#302358", fontFamily: "RubikBold", fontSize: 12 }}>{Math.floor(e.activeElapsedMs / 60000)}m · {labels[e.mood!]}</Text></Pressable>)}
    </ScrollView>
  </View>;
}

export function QuestJourneyVideos({ events, accent = T.blue, recent = false, loading = false }: { events: JourneyEvent[]; accent?: string; recent?: boolean; loading?: boolean }) {
  const videos = events.filter(e => e.kind === "video").sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  if (!recent && !videos.length) return null;
  const visible = recent ? videos.slice(0, 6) : videos;
  return <View style={{ gap: 11 }}>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}><Text style={{ color: T.dark, fontFamily: "RubikBlack", fontSize: 20 }}>{recent ? "Recent videos" : "Video moments"}</Text><Text style={{ color: T.muted, fontFamily: "RubikBold", fontSize: 12 }}>{loading ? "Loading…" : videos.length ? `${videos.length} captured` : "No videos yet"}</Text></View>
    {loading || !videos.length ? <QuestSectionPlaceholder accent={accent} icon="videocam-outline" title="No videos yet" detail="Capture a short clip to bring your quest to life." loading={loading} /> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }}>{visible.map(video => <QuestVideoMoment key={video.id} event={video} accent={accent} tile />)}</ScrollView>}
  </View>;
}

export function QuestJourneyPanel({ accent, suppressed, onCapture, placement, motionEnabled = true }: {
  accent: string; suppressed: boolean; onCapture: (prompt: QuestPrompt) => void;
  placement?: "below-map" | "overlay"; motionEnabled?: boolean;
}) {
  const { user } = useAuth();
  const { snapshot } = useActiveQuest();
  const legacyElapsed = useActiveQuestElapsedDuration(snapshot?.session);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const refresh = () => { if (timer) clearInterval(timer); if (AppState.currentState === "active") { setNow(Date.now()); timer = setInterval(() => setNow(Date.now()), 1000); } };
    refresh(); const subscription = AppState.addEventListener("change", refresh);
    return () => { if (timer) clearInterval(timer); subscription.remove(); };
  }, []);
  const elapsed = snapshot?.session.journey?.version === 2 ? journeyElapsedMs(snapshot.session, now) : legacyElapsed;
  const [moodOpen, setMoodOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!snapshot || !user) return null;
  const journey = snapshot.session.journey ?? emptyJourney();
  const prompts = availablePrompts(elapsed, journey).filter(prompt => {
    // Standard mood and capture reminders sit below the map.
    // Named side tasks keep their floating placement.
    if (prompt.kind === "note" || prompt.responseKind === "note") return false;
    const belowMap = prompt.kind === "mood"
      || (prompt.kind === "capture" && (prompt.title ?? "Capture a little moment") === "Capture a little moment");
    return placement === "below-map" ? belowMap : placement === "overlay" ? !belowMap : true;
  });
  const moodPrompt = prompts.find(prompt => prompt.kind === "mood");
  const moodNotificationId = prompts.find(prompt => prompt.kind === "mood")?.id ?? "mood:anytime";
  async function dismiss(id: string) {
    try { await dismissJourneyPrompt(snapshot!.session.sessionId, id); void syncQuestJourney(snapshot!.session.sessionId).catch(() => undefined); }
    catch { setError("Couldn’t dismiss this suggestion. Try again."); }
  }
  const showMood = Boolean(moodPrompt);
  const creativePrompts = prompts.filter(prompt => prompt.kind !== "mood");
  if (suppressed || (!showMood && !creativePrompts.length && !error && !moodOpen)) return null;
  return <View style={{ gap: 12 }}>
    {showMood && <QuestNotification title="Mood check-in" detail="How are you feeling?" rewardXp={moodPrompt?.xp} icon="happy-outline" accent={accent} onOpen={() => setMoodOpen(true)} onDismiss={() => dismiss(moodNotificationId)} />}
    {creativePrompts.map(prompt => <SideTaskMotion key={prompt.id} remaining={(prompt.expiresMs ?? Infinity) - elapsed} motionEnabled={motionEnabled}>
      <QuestNotification title={prompt.title ?? "Capture a little moment"} detail={prompt.description ?? "Photo or video"} rewardXp={prompt.xp} countdown={prompt.expiresMs === undefined ? undefined : `${Math.floor(Math.ceil(Math.max(0, prompt.expiresMs - elapsed) / 1000) / 60)}:${String(Math.ceil(Math.max(0, prompt.expiresMs - elapsed) / 1000) % 60).padStart(2, "0")}`} icon="camera-outline" accent={accent} onOpen={() => onCapture(prompt)} onDismiss={() => dismiss(prompt.id)} />
    </SideTaskMotion>)}
    {error ? <Text accessibilityRole="alert" style={{ color: T.red }}>{error}</Text> : null}
    {moodOpen ? <MoodForm ownerId={user.id} entryDate={toLocalDateKey(new Date())} mood={null} editable saving={false} checkInOnly successXp={moodPrompt?.xp ?? 5} onClose={() => setMoodOpen(false)} onSave={async mood => {
      const elapsedNow = journeyElapsedMs(snapshot.session);
      const prompt = availablePrompts(elapsedNow, journey).find(p => p.kind === "mood");
      await saveJourneyEvent(snapshot.session.sessionId, { kind: "mood", mood, activeElapsedMs: elapsedNow, prompt });
      return true;
    }} /> : null}
  </View>;
}

export function CompletedQuestJourney({ completionId }: { completionId: string }) {
  const [journey, setJourney] = useState<QuestJourney>(emptyJourney);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true; setError(false);
    void fetchCompletedQuestJourney(completionId).then(data => { if (current) setJourney(data); }).catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [completionId, retry]);
  if (error) return <Pressable accessibilityRole="button" onPress={() => setRetry(n => n + 1)} style={{ minHeight: 44 }}><Text style={{ color: T.muted }}>Mood journey couldn’t load. Tap to retry.</Text></Pressable>;
  if (!journey.events.length) return null;
  return <View style={{ gap: 16 }}><QuestMoodGraph events={journey.events} /><QuestJourneyVideos events={journey.events} />{journey.events.some(e => e.xp > 0) ? <Text style={{ color: T.muted, fontFamily: "Rubik" }}>+{journey.events.reduce((sum, e) => sum + e.xp, 0)} activity bonus XP earned during this quest</Text> : null}</View>;
}

function SideTaskMotion({ remaining, animateOnMount = true, motionEnabled = true, children }: { remaining: number; animateOnMount?: boolean; motionEnabled?: boolean; children: React.ReactNode }) {
  const reduced = useReducedMotionPreference();
  const rotation = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.get()}deg` }] }));
  const urgent = remaining <= 60000;
  useEffect(() => {
    cancelAnimation(rotation);
    rotation.set(0);
    if (!motionEnabled) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const refresh = () => {
      if (timer) clearInterval(timer); cancelAnimation(rotation); rotation.set(0);
      if (!reduced && AppState.currentState === "active") timer = setInterval(() => {
        rotation.set(withSequence(withTiming(-1.5, { duration: 90 }), withTiming(1.5, { duration: 120 }), withTiming(-0.7, { duration: 100 }), withTiming(0, { duration: 100 })));
      }, urgent ? 4000 : 10000);
    };
    refresh(); const subscription = AppState.addEventListener("change", refresh);
    return () => { if (timer) clearInterval(timer); subscription.remove(); cancelAnimation(rotation); };
  }, [reduced, urgent, rotation, motionEnabled]);
  if (!motionEnabled) return <View>{children}</View>;
  return <Animated.View entering={!animateOnMount ? undefined : reduced ? FadeIn.duration(120) : ZoomIn.springify().damping(18).stiffness(180)} layout={reduced ? undefined : LinearTransition.duration(180)} style={style}>{children}</Animated.View>;
}
