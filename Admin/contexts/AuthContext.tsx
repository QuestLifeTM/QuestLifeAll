import { Session, User } from "@supabase/supabase-js";
import { SplashScreen } from "expo-router";
import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { getMyAdminState, isUserEmailVerified } from "@/services/auth/authService";
import { syncOnboarding } from "@/services/auth/onboardingService";
import { AdminAccountState } from "@/types/onboarding";

async function fetchAdminState() {
  const state = await getMyAdminState();
  // Only the server function can read how this session signed in, which proves the first two steps.
  return state.state === "onboarding" && (state.step === "email" || state.step === "password")
    ? syncOnboarding()
    : state;
}

SplashScreen.preventAutoHideAsync().catch(() => undefined);

type AuthContextValue = {
  /** Null while loading, or when signed out. */
  adminState: AdminAccountState | null;
  adminStateFailed: boolean;
  initializing: boolean;
  isConfigured: boolean;
  isEmailVerified: boolean;
  /** Applies a state the server just returned, or fetches the latest one. */
  refreshAdminState: (next?: AdminAccountState) => Promise<void>;
  session: Session | null;
  user: User | null;
};

const AuthContext = createContext<AuthContextValue>({
  adminState: null,
  adminStateFailed: false,
  initializing: true,
  isConfigured: isSupabaseConfigured,
  isEmailVerified: false,
  refreshAdminState: async () => undefined,
  session: null,
  user: null,
});

export function AuthProvider({ children }: PropsWithChildren) {
  const [initializing, setInitializing] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [adminState, setAdminState] = useState<AdminAccountState | null>(null);
  const [adminStateFailed, setAdminStateFailed] = useState(false);
  const latestRequest = useRef(0);

  useEffect(() => {
    let mounted = true;

    if (!isSupabaseConfigured) {
      setInitializing(false);
      SplashScreen.hideAsync().catch(() => undefined);
      return () => {
        mounted = false;
      };
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) {
          setSession(data.session);
        }
      })
      .finally(() => {
        if (mounted) {
          setInitializing(false);
          SplashScreen.hideAsync().catch(() => undefined);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      // Ignore late auth events after the provider unmounts during reloads.
      if (mounted) {
        setSession(nextSession);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user.id;

  const refreshAdminState = useCallback(async (next?: AdminAccountState) => {
    const request = ++latestRequest.current;
    const state = next ?? (await fetchAdminState());
    // A slower, older answer must not replace a newer one.
    if (request !== latestRequest.current) return;
    setAdminState(state);
    setAdminStateFailed(false);
    if (state.state === "none" || state.state === "disabled") {
      await supabase.auth.signOut().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    latestRequest.current += 1;
    setAdminState(null);
    setAdminStateFailed(false);
    if (!userId) return;

    const check = () => refreshAdminState().catch(() => setAdminStateFailed(true));
    void check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, [refreshAdminState, userId]);

  const value = useMemo(
    () => ({
      adminState,
      adminStateFailed,
      initializing,
      isConfigured: isSupabaseConfigured,
      isEmailVerified: session?.user
        ? isUserEmailVerified(session.user)
        : false,
      refreshAdminState,
      session,
      user: session?.user ?? null,
    }),
    [adminState, adminStateFailed, initializing, refreshAdminState, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
