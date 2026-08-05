"use client";

import { useState } from "react";
import { useAuth } from "../(context)/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Loader2, Mail, KeyRound } from "lucide-react";
import { LogoMark } from "./brand";
import { noAutofillProps } from "../(lib)/no-autofill";

interface AuthScreenProps {
  onSkip: () => void;
}

export default function AuthScreen({ onSkip }: AuthScreenProps) {
  const { error, clearError, signInWithPassword, signUpWithPassword, signInWithGoogle } =
    useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [notice, setNotice] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    clearError();
    setNotice("");
    const ok =
      mode === "signin"
        ? await signInWithPassword(email, password)
        : await signUpWithPassword(email, password);
    if (ok && mode === "signup") {
      setNotice("Account created. Check your email if confirmation is required, then sign in.");
      setMode("signin");
    }
    setIsLoading(false);
  };

  const handleGoogle = async () => {
    clearError();
    await signInWithGoogle();
  };

  return (
    <div className="relative flex w-full max-w-md flex-col items-center px-1">
      <Card className="relative w-full overflow-hidden border-border/80 shadow-2xl shadow-black/40 backdrop-blur-sm">
        <LogoMark className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 opacity-[0.08] sm:h-48 sm:w-48" />

        <CardHeader className="items-center space-y-4 pb-2 pt-8 text-center">
          <div className="ring-glow overflow-hidden rounded-2xl">
            <LogoMark className="h-16 w-16" />
          </div>
          <div className="space-y-1.5">
            <h1 className="caret-blink font-headline text-2xl font-semibold tracking-tight text-glow sm:text-3xl">
              VaultLock
            </h1>
            <p className="text-sm text-muted-foreground">
              {mode === "signin"
                ? "Sign in to sync your vault across devices."
                : "Create an account to sync your vault across devices."}
            </p>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          <Button variant="outline" className="w-full" onClick={handleGoogle} type="button">
            <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.24 1.4-1.7 4.1-5.5 4.1-3.3 0-6-2.7-6-6.2s2.7-6.2 6-6.2c1.9 0 3.1.8 3.9 1.5l2.7-2.6C17 3.1 14.7 2 12 2 6.9 2 2.8 6.1 2.8 11.2s4.1 9.2 9.2 9.2c5.3 0 8.8-3.7 8.8-9 0-.6-.1-1.1-.15-1.6H12z"
              />
            </svg>
            Continue with Google
          </Button>

          <div className="my-4 flex items-center gap-3">
            <Separator className="flex-1" />
            <span className="text-xs text-muted-foreground">or</span>
            <Separator className="flex-1" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5" autoComplete="off">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
                required
                aria-label="Email"
                {...noAutofillProps}
              />
            </div>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="account-password"
                type="password"
                placeholder="Account password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9 font-code tracking-wide"
                required
                minLength={6}
                aria-label="Account password"
                {...noAutofillProps}
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            {notice && <p className="text-sm text-primary">{notice}</p>}
            <Button type="submit" className="w-full font-medium" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isLoading
                ? "Processing..."
                : mode === "signin"
                ? "Sign in"
                : "Create account"}
            </Button>
          </form>

          <button
            type="button"
            className="mt-3 w-full text-center text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              clearError();
              setNotice("");
              setMode(mode === "signin" ? "signup" : "signin");
            }}
          >
            {mode === "signin"
              ? "Need an account? Create one"
              : "Already have an account? Sign in"}
          </button>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            This account only unlocks sync. Your vault still needs your separate master
            password on every device — we never see it.
          </p>
        </CardContent>
      </Card>

      <button
        type="button"
        onClick={onSkip}
        className="mt-5 max-w-xs text-center text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
      >
        Continue without an account (this device only, no sync)
      </button>
    </div>
  );
}
