import { useFeedback } from "@/components/Feedback";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";

import {
  AccountAlreadyExistsError,
  createAdminPassword,
  EmailNotVerifiedError,
  getAdminLoginState,
  signInWithEmail,
} from "@/services/auth/authService";
import { getAuthErrorMessage } from "@/utils/authErrors";

import { adminThemes } from "@/components/theme";
import { AuthInput, PrimaryButton, PasswordToggle } from "@/components/auth/AuthControls";
import { MotionFrame, useReducedMotionPreference } from "@/components/admin/motion";
const C = adminThemes.dark;

type LoginStep = "email" | "password" | "create_password";

export default function LoginScreen() {
  const { alert } = useFeedback();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const compact = width < 560;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState<LoginStep>("email");
  const [stepMessage, setStepMessage] = useState("Enter your admin email first. If you were invited, you will create your password next.");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const reducedMotion = useReducedMotionPreference();
  const normalizedEmail = email.trim().toLowerCase();
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail);
  const passwordValid = password.length > 0;
  const createPasswordValid =
    password.length >= 8 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /\d/.test(password) &&
    password === confirmPassword;

  async function handleEmailContinue() {
    if (!emailValid) return;

    try {
      setLoading(true);
      const state = await getAdminLoginState(normalizedEmail);

      if (!state.allowed) {
        setStepMessage(state.message ?? "This email does not have admin access yet.");
        return;
      }

      setPassword("");
      setConfirmPassword("");
      setStep(state.firstTime ? "create_password" : "password");
      setStepMessage(state.message ?? (state.firstTime ? "Create your admin password." : "Enter your admin password."));
    } catch (error) {
      alert("Unable to check admin access", getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordLogin() {
    try {
      setLoading(true);
      await signInWithEmail(normalizedEmail, password);
      router.replace(typeof next === "string" && next.startsWith("/admin") ? next : "/admin/published");
    } catch (error) {
      if (error instanceof EmailNotVerifiedError) {
        alert(
          "Email not confirmed",
          "Your account exists, but your email is not confirmed yet. We sent you a new confirmation link.",
          [
            {
              text: "OK",
              onPress: () =>
                router.replace({
                  pathname: "/(auth)/verify-email",
                  params: { email: error.email },
                }),
            },
          ],
        );
        return;
      }

      alert("Sign in failed", getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleCreatePassword() {
    try {
      setLoading(true);
      const result = await createAdminPassword(normalizedEmail, password);

      if (result.needsVerification) {
        router.replace({
          pathname: "/(auth)/verify-email",
          params: { email: result.email },
        });
        return;
      }

      router.replace(typeof next === "string" && next.startsWith("/admin") ? next : "/admin/published");
    } catch (error) {
      if (error instanceof AccountAlreadyExistsError) {
        setStep("password");
        setStepMessage("That admin account already exists. Sign in with the password for this email.");
        setPassword("");
        setConfirmPassword("");
        return;
      }

      alert("Unable to create password", getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  function resetEmailStep() {
    setStep("email");
    setPassword("");
    setConfirmPassword("");
    setStepMessage("Enter your admin email first. If you were invited, you will create your password next.");
  }

  const disabled = loading || (step === "email" ? !emailValid : step === "password" ? !passwordValid : !createPasswordValid);
  const submit = step === "email" ? handleEmailContinue : step === "password" ? handlePasswordLogin : handleCreatePassword;
  return (
    <View style={{ flex: 1, backgroundColor: C.page }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: compact ? 20 : 48 }}>
        <MotionFrame motionKey="login" reducedMotion={reducedMotion} style={{ width: "100%", maxWidth: 1120, alignSelf: "center" }}>
          <View style={{ flexDirection: wide ? "row" : "column", gap: wide ? 96 : 32, alignItems: wide ? "center" : "stretch" }}>
            <View style={{ flex: wide ? 1 : undefined, gap: 48 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.active, alignItems: "center", justifyContent: "center" }}><Ionicons name="flash" color={C.accent} size={22} /></View>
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
                <Text accessibilityRole="header" style={{ color: C.text, fontSize: 28, fontWeight: "600", letterSpacing: -0.8 }}>{step === "create_password" ? "Make it yours" : "Welcome back"}</Text>
                <Text accessibilityLiveRegion="polite" style={{ color: C.muted, fontSize: 14, lineHeight: 22 }}>{stepMessage}</Text>
              </View>
              <View style={{ gap: 20 }}>
                <AuthInput label="Email address" icon="mail-outline" autoComplete="email" keyboardType="email-address" placeholder="you@example.com" value={email} onChangeText={value => { setEmail(value); if (step !== "email") resetEmailStep(); }} onSubmitEditing={() => { if (!disabled) void submit(); }} />
                {step !== "email" ? <AuthInput label={step === "create_password" ? "Create password" : "Password"} icon="lock-closed-outline" autoComplete={step === "create_password" ? "new-password" : "current-password"} placeholder="Enter your password" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} rightElement={<PasswordToggle visible={showPassword} onPress={() => setShowPassword(current => !current)} />} onSubmitEditing={() => { if (!disabled) void submit(); }} /> : null}
                {step === "create_password" ? <><Text style={{ color: C.muted, fontSize: 12, lineHeight: 19 }}>Use at least 8 characters, including uppercase, lowercase, and a number.</Text><AuthInput label="Confirm password" icon="shield-checkmark-outline" autoComplete="new-password" placeholder="Repeat your password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry={!showPassword} error={confirmPassword.length > 0 && password !== confirmPassword ? "Passwords do not match." : undefined} /></> : null}
                {step === "password" ? <Pressable accessibilityRole="button" onPress={() => router.push("/(auth)/forgot-password")} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-end" }}><Text style={{ color: C.accent, fontSize: 13 }}>Forgot password?</Text></Pressable> : null}
                <PrimaryButton disabled={disabled} loading={loading} onPress={submit} title={loading ? "Please wait…" : step === "email" ? "Continue" : step === "password" ? "Sign in" : "Create password"} />
                {step !== "email" ? <Pressable accessibilityRole="button" onPress={resetEmailStep} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}><Text style={{ color: C.muted, fontSize: 13 }}>Use a different email</Text></Pressable> : null}
              </View>
              <View style={{ borderTopWidth: 1, borderTopColor: C.border, paddingTop: 20, flexDirection: "row", gap: 8 }}><Ionicons name="shield-checkmark-outline" size={15} color={C.faint} /><Text style={{ flex: 1, color: C.faint, fontSize: 12, lineHeight: 19 }}>An invitation is required. Contact your workspace administrator for access.</Text></View>
            </View>
          </View>
        </MotionFrame>
      </ScrollView>
    </View>
  );
}
