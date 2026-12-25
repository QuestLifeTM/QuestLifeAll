import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { useReducedMotionPreference } from "@/components/admin/motion";
import { PrimaryButton } from "@/components/auth/AuthControls";
import { useSubmit } from "@/components/onboarding/hooks";
import { InlineMessage, StepHeader, TextButton } from "@/components/onboarding/parts";
import { UsernameIssue } from "@/components/onboarding/ProfileStep";
import { radius, T } from "@/components/theme";
import { useAuth } from "@/contexts/AuthContext";
import { completeOnboarding } from "@/services/auth/onboardingService";
import { OnboardingProfile } from "@/types/onboarding";

const CELEBRATION_MS = 1200;

type FinishStepProps = {
  email: string;
  onCelebrate: () => void;
  onEdit: (issue: UsernameIssue | null) => void;
  profile: OnboardingProfile;
};

export function FinishStep({ email, onCelebrate, onEdit, profile }: FinishStepProps) {
  const { refreshAdminState } = useAuth();
  const reducedMotion = useReducedMotionPreference();
  const { busy, error, run } = useSubmit();
  const rows = [
    { label: "Name", value: [profile.firstName, profile.lastName].filter(Boolean).join(" ") },
    { label: "Username", value: profile.username ? `@${profile.username}` : "" },
    { label: "Email", value: email },
  ];

  function finish() {
    void run(async () => {
      const result = await completeOnboarding();
      if (result.errors && Object.keys(result.errors).length > 0) {
        onEdit(result.errors.username ? { error: result.errors.username, username: profile.username ?? "" } : null);
        await refreshAdminState(result.state);
        return;
      }
      if (result.state.state !== "active") {
        await refreshAdminState(result.state);
        return;
      }
      if (!reducedMotion) {
        onCelebrate();
        await new Promise((resolve) => setTimeout(resolve, CELEBRATION_MS));
      }
      await refreshAdminState(result.state);
      router.replace("/admin/quests");
    });
  }

  return (
    <>
      <StepHeader icon="flag-outline" title="Ready when you are">
        Check your details, then finish to open the admin workspace.
      </StepHeader>
      <View style={styles.form}>
        <View style={styles.review}>
          {rows.map((row, index) => (
            <View key={row.label} style={[styles.row, index > 0 ? styles.divided : null]}>
              <Text style={styles.label}>{row.label}</Text>
              <Text style={styles.value}>{row.value}</Text>
            </View>
          ))}
        </View>
        <InlineMessage message={error} />
        <PrimaryButton disabled={busy} loading={busy} onPress={finish} title={busy ? "Finishing…" : "Finish"} />
        <TextButton disabled={busy} onPress={() => onEdit(null)} title="Edit profile" />
      </View>
    </>
  );
}

export function AllSet() {
  return (
    <View accessibilityLiveRegion="polite" style={styles.allSet}>
      <View style={styles.check}><Ionicons name="checkmark" size={32} color={T.blue} /></View>
      <Text accessibilityRole="header" style={styles.allSetTitle}>You're all set</Text>
      <Text style={styles.allSetBody}>Opening your workspace…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 20 },
  review: { borderWidth: 1, borderColor: T.border, borderRadius: radius.lg, backgroundColor: T.input, paddingHorizontal: 16 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingVertical: 14 },
  divided: { borderTopWidth: 1, borderTopColor: T.border },
  label: { color: T.muted, fontSize: 13 },
  value: { flex: 1, color: T.dark, fontSize: 14, fontWeight: "500", textAlign: "right", overflowWrap: "anywhere" } as object,
  allSet: { minHeight: 260, alignItems: "center", justifyContent: "center", gap: 12 },
  check: { width: 64, height: 64, borderRadius: 32, backgroundColor: T.pill, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  allSetTitle: { color: T.dark, fontSize: 28, fontWeight: "600", letterSpacing: -0.8 },
  allSetBody: { color: T.muted, fontSize: 14 },
});
