"use client";

import { useState } from "react";
import { useVault } from "../(context)/vault-provider";
import { useAuth } from "../(context)/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Loader2, Fingerprint, KeyRound, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getProfile, saveProfile } from "../(lib)/profile";
import { LogoMark } from "./brand";
import { noAutofillProps } from "../(lib)/no-autofill";

export default function LockScreen() {
  const {
    vaultExists,
    unlockVault,
    createVault,
    biometricSupported,
    biometricEnabled,
    enableBiometric,
    unlockWithBiometric,
    syncEnabled,
    isSyncing,
  } = useVault();
  const { session } = useAuth();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [wantsBiometric, setWantsBiometric] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isBiometricLoading, setIsBiometricLoading] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const offerBiometricEnroll = biometricSupported && !biometricEnabled;
  const offerBiometricUnlock = vaultExists && biometricSupported && biometricEnabled;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    const success = await unlockVault(password);
    if (!success) {
      setError("Incorrect password. Please try again.");
    } else if (offerBiometricEnroll && wantsBiometric) {
      const result = await enableBiometric(password);
      if (result.ok) {
        toast({
          title: "Biometric unlock enabled",
          description: result.message ?? "You can now unlock this vault with your device's biometrics.",
        });
      } else if (result.message) {
        toast({ title: "Biometric unlock not enabled", description: result.message, variant: "destructive" });
      }
    }
    setIsLoading(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 12) {
      setError("Password must be at least 12 characters long.");
      return;
    }
    setIsLoading(true);
    setError("");
    await createVault(password);
    saveProfile({ name: name.trim() || getProfile().name });
    let biometricNotice: { title: string; description?: string; variant?: "destructive" } | null = null;
    if (offerBiometricEnroll && wantsBiometric) {
      const result = await enableBiometric(password);
      if (result.ok && result.message) {
        biometricNotice = { title: "Biometric unlock enabled", description: result.message };
      } else if (!result.ok && result.message) {
        biometricNotice = { title: "Biometric unlock not enabled", description: result.message, variant: "destructive" };
      }
    }
    toast({
      title: "Vault created",
      description: "Your secure vault has been set up on this device.",
    });
    if (biometricNotice) toast(biometricNotice);
    setIsLoading(false);
  };

  const handleBiometricUnlock = async () => {
    setIsBiometricLoading(true);
    setError("");
    const success = await unlockWithBiometric();
    if (!success) {
      setError("Biometric unlock failed. Use your master password instead.");
    }
    setIsBiometricLoading(false);
  };

  return (
    <div className="relative flex w-full max-w-md flex-col items-center px-1">
      <Card className="relative w-full overflow-hidden border-border/80 shadow-2xl shadow-black/40 backdrop-blur-sm">
        {/* Ambient signature mark, faded into the card */}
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
              {vaultExists
                ? "Enter your master password to unlock this vault."
                : "Set a master password to seal a new vault on this device."}
            </p>
            {session && isSyncing && (
              <p className="text-xs text-muted-foreground">Syncing vault…</p>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {offerBiometricUnlock && (
            <>
              <Button
                type="button"
                variant="outline"
                className="ring-glow w-full"
                onClick={handleBiometricUnlock}
                disabled={isBiometricLoading}
              >
                {isBiometricLoading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Fingerprint className="mr-2 h-4 w-4" />
                )}
                Unlock with Face ID / fingerprint
              </Button>
              <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-border" />
                or use your password
                <div className="h-px flex-1 bg-border" />
              </div>
            </>
          )}
          <form
            onSubmit={vaultExists ? handleUnlock : handleCreate}
            className="space-y-3.5"
            autoComplete="off"
          >

            {!vaultExists && (
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="name"
                  type="text"
                  placeholder="Your name (shown in the app)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="pl-9"
                  aria-label="Your name"
                />
              </div>
            )}
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                type="password"
                placeholder="Master password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9 font-code tracking-wide"
                required
                aria-label="Master Password"
                {...noAutofillProps}
              />
            </div>
            {!vaultExists && (
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="confirm-password"
                  type="password"
                  placeholder="Confirm master password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pl-9 font-code tracking-wide"
                  required
                  aria-label="Confirm Master Password"
                  {...noAutofillProps}
                />
              </div>
            )}
            {offerBiometricEnroll && (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="enable-biometric"
                  checked={wantsBiometric}
                  onCheckedChange={(checked) => setWantsBiometric(checked === true)}
                />
                <Label htmlFor="enable-biometric" className="text-xs font-normal text-muted-foreground">
                  Enable biometric unlock on this device
                </Label>
              </div>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full font-medium" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isLoading ? "Processing..." : vaultExists ? "Unlock vault" : "Create vault"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <p className="mt-5 max-w-xs text-center text-xs text-muted-foreground">
        {syncEnabled && session
          ? "Your vault is end-to-end encrypted before it ever leaves this device — we only ever store ciphertext."
          : "Your vault is encrypted and stored only in this browser. Nothing is uploaded, and there's currently no sync to other devices."}
      </p>
    </div>
  );
}
