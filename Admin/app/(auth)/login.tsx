import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Image, ScrollView, Text, View, useWindowDimensions } from "react-native";

import { MotionFrame, useReducedMotionPreference } from "@/components/admin/motion";
import { AuthInput, Divider, OutlineButton, PasswordToggle, PrimaryButton } from "@/components/auth/AuthControls";
import { useSubmit } from "@/components/onboarding/hooks";
import { InlineMessage, TextButton } from "@/components/onboarding/parts";
import { isEmail, normalizeEmail } from "@/components/onboarding/validation";
import { adminThemes } from "@/components/theme";
import { EmailNotVerifiedError, signInWithEmail } from "@/services/auth/authService";
import { getAuthErrorMessage } from "@/utils/authErrors";

const C = adminThemes.dark;

export default function LoginScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const compact = width < 560;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [unverified, setUnverified] = useState(false);
  const reducedMotion = useReducedMotionPreference();
  const { busy, error, run, setError } = useSubmit(getAuthErrorMessage);
  const ready = isEmail(email) && password.length > 0;

  function submit() {
    if (!ready) return;
    void run(async () => {
      setUnverified(false);
      try {
        await signInWithEmail(normalizeEmail(email), password);
      } catch (failure) {
        if (!(failure instanceof EmailNotVerifiedError)) throw failure;
        setUnverified(true);
      }
    });
  }

  function clearErrors() {
    setError(null);
    setUnverified(false);
  }

  function openInvite() {
    router.push(isEmail(email) ? { pathname: "/invite", params: { email: normalizeEmail(email) } } : "/invite");
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: compact ? 20 : 48 }}>
        <MotionFrame motionKey="login" reducedMotion={reducedMotion} style={{ width: "100%", maxWidth: 1120, alignSelf: "center" }}>
          <View style={{ flexDirection: wide ? "row" : "column", gap: wide ? 96 : 32, alignItems: wide ? "center" : "stretch" }}>
            <View style={{ flex: wide ? 1 : undefined, gap: 48 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Image source={require("../../assets/questlife-favicon.png")} accessibilityLabel="QuestLife logo" style={{ width: 40, height: 40, borderRadius: 12 }} />
                <Text style={{ color: C.text, fontSize: 20, fontWeight: "600", letterSpacing: -0.6 }}>QuestLife <Text style={{ color: C.faint, fontWeight: "400" }}>/ Admin</Text></Text>
              </View>
              {wide ? <>
                <View style={{ gap: 20 }}>
                  <Text style={{ color: C.faint, fontSize: 11, letterSpacing: 2 }}>THE CONTENT WORKSPACE</Text>
                  <Text style={{ color: C.text, fontSize: 52, lineHeight: 58, fontWeight: "500", letterSpacing: -2 }}>Small quests.{'\n'}Real possibilities.</Text>
                  <Text style={{ color: C.muted, fontSize: 16, lineHeight: 26, maxWidth: 380 }}>A focused space to shape the next adventure. Create, refine, and publish experiences worth stepping outside for.</Text>
                </View>
                <View style={{ borderTopWidth: 1, borderTopColor: C.border, paddingTop: 28, gap: 24 }}>
                  {[{ n: "01", title: "Create with intention", detail: "Turn an idea into a thoughtful quest." }, { n: "02", title: "Make it ready", detail: "Review the details before they go live." }, { n: "03", title: "Put it into the world", detail: "Publish something people can experience." }].map(item => <View key={item.n} style={{ flexDirection: "row", gap: 16 }}><Text style={{ color: C.faint, fontSize: 12, paddingTop: 3 }}>{item.n}</Text><View style={{ gap: 5 }}><Text style={{ color: C.text, fontSize: 14, fontWeight: "500" }}>{item.title}</Text><Text style={{ color: C.muted, fontSize: 13 }}>{item.detail}</Text></View></View>)}
                </View>
              </> : null}
            </View>
            <View style={{ flex: wide ? 1 : undefined, width: "100%", maxWidth: 460, alignSelf: "center", backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: compact ? 24 : 36, gap: 28 }}>
              <View style={{ gap: 12 }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: C.cardAlt, alignItems: "center", justifyContent: "center", marginBottom: 8 }}><Ionicons name="lock-closed-outline" size={20} color={C.accent} /></View>
                <Text accessibilityRole="header" style={{ color: C.text, fontSize: 28, fontWeight: "600", letterSpacing: -0.8 }}>Welcome back</Text>
                <Text style={{ color: C.muted, fontSize: 14, lineHeight: 22 }}>Sign in with your admin email and password.</Text>
              </View>
              <View style={{ gap: 20 }}>
                <AuthInput label="Email address" icon="mail-outline" autoComplete="email" keyboardType="email-address" placeholder="you@example.com" editable={!busy} value={email} onChangeText={value => { setEmail(value); clearErrors(); }} onSubmitEditing={submit} />
                <View style={{ gap: 4 }}>
                  <AuthInput label="Password" icon="lock-closed-outline" autoComplete="current-password" placeholder="Enter your password" editable={!busy} value={password} onChangeText={value => { setPassword(value); clearErrors(); }} secureTextEntry={!showPassword} rightElement={<PasswordToggle visible={showPassword} onPress={() => setShowPassword(current => !current)} />} onSubmitEditing={submit} />
                  <TextButton align="flex-end" disabled={busy} onPress={() => router.push("/(auth)/forgot-password")} title="Forgot password?" />
                </View>
                <InlineMessage message={unverified ? "Your email isn't verified yet. Use your invitation code to verify it and finish setting up." : error}>
                  {unverified ? <TextButton align="flex-start" onPress={openInvite} title="Verify with my invitation code" /> : null}
                </InlineMessage>
                <PrimaryButton disabled={!ready || busy} loading={busy} onPress={submit} title={busy ? "Signing in…" : "Sign in"} />
                <Divider />
                <OutlineButton disabled={busy} onPress={openInvite} title="I have an invitation code" />
              </View>
              <View style={{ borderTopWidth: 1, borderTopColor: C.border, paddingTop: 20, flexDirection: "row", gap: 8 }}><Ionicons name="shield-checkmark-outline" size={15} color={C.faint} /><Text style={{ flex: 1, color: C.faint, fontSize: 12, lineHeight: 19 }}>An invitation is required. Contact your workspace administrator for access.</Text></View>
            </View>
          </View>
        </MotionFrame>
      </ScrollView>
    </View>
  );
}
