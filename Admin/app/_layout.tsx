import { Href, Redirect, Stack, router, useGlobalSearchParams, usePathname, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";

import { T } from "@/components/theme";
import { OutlineButton, PrimaryButton } from "@/components/auth/AuthControls";
import { AuthScaffold } from "@/components/auth/AuthScaffold";
import { AuthTitle } from "@/components/auth/AuthText";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ContentProvider } from "@/contexts/ContentContext";
import { initializeSentry, Sentry } from "@/lib/sentry";
import { signOut } from "@/services/auth/authService";

import { FeedbackProvider } from "@/components/Feedback";
import { WebPolish } from "@/components/WebPolish";

initializeSentry("admin");

function RootLayout() {
  return (
    <AuthProvider>
      <ContentProvider>
        <FeedbackProvider><WebPolish /><AdminAppLayout /></FeedbackProvider>
      </ContentProvider>
    </AuthProvider>
  );
}

export default Sentry.wrap(RootLayout);

function InvitationClosed({ reason }: { reason: "expired" | "revoked" }) {
  const expired = reason === "expired";
  return (
    <AuthScaffold>
      <AuthTitle
        subtitle={expired
          ? "Ask your super admin to extend it or send you a new code. Everything you've filled in is saved."
          : "A super admin closed this invitation. Contact them if you think this is a mistake."}
      >
        {expired ? "Your invitation has expired" : "This invitation is closed"}
      </AuthTitle>
      <View style={{ gap: 12 }}>
        {expired ? <PrimaryButton title="Enter a new code" onPress={() => router.replace("/invite" as Href)} /> : null}
        <OutlineButton title="Sign out" onPress={() => { signOut().catch(() => undefined); }} />
      </View>
    </AuthScaffold>
  );
}

function AdminAppLayout() {
  const { next } = useGlobalSearchParams<{ next?: string }>();
  const pathname = usePathname();
  const segments = useSegments();
  const { adminState, adminStateFailed, initializing, refreshAdminState, session } = useAuth();
  const route = segments[0] as string | undefined;
  const isAuthRoute = route === "(auth)";
  const isCallbackRoute = route === "auth";
  const isInviteRoute = route === "invite";
  const isOnboardingRoute = route === "onboarding";
  // Reachable signed in too: the emailed code signs the person in before they choose a password.
  const isResetRoute = route === "reset-password";
  const speedInsightsRoute = pathname.startsWith("/admin/quest/") ? "/admin/quest/[id]" : pathname;

  // The invite and reset screens hold a typed code or password, so a brief lookup must not unmount them.
  const checkingAccess = session && !adminState && !isInviteRoute && !isResetRoute && !isAuthRoute;
  if (initializing || checkingAccess) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 24, backgroundColor: T.bg }}>
        {adminStateFailed ? (
          <>
            <Text accessibilityLiveRegion="polite" style={{ color: T.muted, textAlign: "center" }}>We couldn't check your access. Check your connection and try again.</Text>
            <Pressable accessibilityRole="button" onPress={() => { refreshAdminState().catch(() => undefined); }} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 16 }}>
              <Text style={{ color: T.blue, fontWeight: "600" }}>Try again</Text>
            </Pressable>
          </>
        ) : (
          <>
            <ActivityIndicator color={T.blue} />
            <Text style={{ color: T.muted, fontWeight: "800", textAlign: "center" }}>Loading QuestLife Admin...</Text>
          </>
        )}
      </View>
    );
  }

  if (!session && !isAuthRoute && !isCallbackRoute && !isInviteRoute && !isResetRoute) {
    return <Redirect href={{ pathname: "/(auth)/login", params: isOnboardingRoute ? {} : { next: pathname } }} />;
  }

  if (session && adminState?.state === "onboarding" && !isOnboardingRoute && !isResetRoute) {
    return <Redirect href={"/onboarding" as Href} />;
  }

  if (session && (adminState?.state === "expired" || adminState?.state === "revoked") && !isInviteRoute && !isResetRoute) {
    return <InvitationClosed reason={adminState.state} />;
  }

  // Finishing onboarding shows a short confirmation before it opens the dashboard itself.
  if (session && adminState?.state === "active" && (isAuthRoute || isInviteRoute || isOnboardingRoute)) {
    return <Redirect href={typeof next === "string" && next.startsWith("/admin") ? (next as Href) : "/admin/quests"} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: T.bg }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: T.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="invite" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="reset-password" />
        <Stack.Screen name="admin" />
      </Stack>
      {Platform.OS === "web" ? (
        <>
          <Analytics route={speedInsightsRoute} />
          <SpeedInsights route={speedInsightsRoute} />
        </>
      ) : null}
    </GestureHandlerRootView>
  );
}
