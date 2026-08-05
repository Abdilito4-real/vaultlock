"use client";

// Account layer, kept deliberately separate from the vault itself.
// This proves *who you are* to Supabase so your encrypted vault blob can
// follow you to another device. It never touches your master password —
// that stays local and is handled entirely by vault-provider.tsx.

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { logAuditEvent } from "../(lib)/audit";

interface AuthContextType {
  isConfigured: boolean;
  loading: boolean;
  session: Session | null;
  userEmail: string | null;
  error: string;
  clearError: () => void;
  signInWithPassword: (email: string, password: string) => Promise<boolean>;
  signUpWithPassword: (email: string, password: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  // Whether the sign-in screen should currently be shown in place of the
  // vault. Starts true (so a fresh, configured install gates on it) and
  // can be dismissed ("continue without an account") or re-requested
  // later — e.g. a "Sign in" button surfaced from inside the app once
  // someone's already skipped it.
  showAuthScreen: boolean;
  dismissAuthScreen: () => void;
  requestAuthScreen: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authScreenDismissed, setAuthScreenDismissed] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      // Use Supabase's own event discriminator rather than diffing
      // session state ourselves — it already distinguishes a real
      // sign-in/out from a token refresh or the initial session restore
      // on page load, so this fires exactly once per actual sign-in,
      // regardless of whether it came from the password form or a
      // Google OAuth redirect.
      if (event === "SIGNED_IN" && newSession) {
        logAuditEvent("account_signed_in", newSession.user.email ?? undefined, newSession.user.id);
      } else if (event === "SIGNED_OUT") {
        logAuditEvent("account_signed_out");
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const clearError = () => setError("");

  const signInWithPassword = async (email: string, password: string): Promise<boolean> => {
    const supabase = getSupabaseClient();
    if (!supabase) return false;
    setError("");
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError(signInError.message);
      return false;
    }
    return true;
  };

  const signUpWithPassword = async (email: string, password: string): Promise<boolean> => {
    const supabase = getSupabaseClient();
    if (!supabase) return false;
    setError("");
    const { error: signUpError } = await supabase.auth.signUp({ email, password });
    if (signUpError) {
      setError(signUpError.message);
      return false;
    }
    return true;
  };

  const signInWithGoogle = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setError("");
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (oauthError) setError(oauthError.message);
  };

  const signOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  const value: AuthContextType = {
    isConfigured: isSupabaseConfigured,
    loading,
    session,
    userEmail: session?.user?.email ?? null,
    error,
    clearError,
    signInWithPassword,
    signUpWithPassword,
    signInWithGoogle,
    signOut,
    showAuthScreen: !authScreenDismissed,
    dismissAuthScreen: () => setAuthScreenDismissed(true),
    requestAuthScreen: () => setAuthScreenDismissed(false),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
