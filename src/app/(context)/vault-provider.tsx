"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import { Credential, EncryptedVault } from "../(lib)/types";
import {
  deriveKey,
  encryptVault,
  decryptVault,
  bufferToBase64,
  base64ToBuffer,
} from "../(lib)/crypto";
import { useInactivityTimer } from "../(hooks)/use-inactivity-timer";
import { useAuth } from "./auth-provider";
import { pullRemoteVault, pushRemoteVault } from "../(lib)/vault-sync";
import {
  isBiometricSupported,
  isBiometricRegistered,
  registerBiometric,
  unlockWithBiometric as biometricUnlock,
  clearBiometric,
} from "../(lib)/webauthn";
import { sendPushToMyDevices } from "../(lib)/push";
import { logAuditEvent } from "../(lib)/audit";

const VAULT_STORAGE_KEY = "vaultlock-vault";
const SETTINGS_STORAGE_KEY = "vaultlock-settings";

const AUTO_LOCK_DELAY_MINUTES = 5;

export interface BiometricEnableResult {
  ok: boolean;
  // Set on both success-with-caveat (e.g. gate-mode fallback) and
  // failure, so the UI can explain what actually happened instead of a
  // generic "didn't work".
  message?: string;
}

interface VaultContextType {
  isLocked: boolean;
  vaultExists: boolean;
  credentials: Credential[];
  derivedKey: CryptoKey | null;
  clipboardTimeout: number;
  isSyncing: boolean;
  syncEnabled: boolean;
  biometricSupported: boolean;
  biometricEnabled: boolean;
  unlockVault: (password: string) => Promise<boolean>;
  lockVault: () => void;
  createVault: (password: string) => Promise<void>;
  addCredential: (credential: Omit<Credential, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  updateCredential: (credential: Credential) => Promise<void>;
  deleteCredential: (id: string) => Promise<void>;
  importCredentials: (
    credentials: Omit<Credential, "id" | "createdAt" | "updatedAt">[]
  ) => Promise<number>;
  setClipboardTimeout: (timeout: number) => void;
  enableBiometric: (password: string) => Promise<BiometricEnableResult>;
  disableBiometric: () => void;
  unlockWithBiometric: () => Promise<boolean>;
}

const VaultContext = createContext<VaultContextType | undefined>(undefined);

export function VaultProvider({ children }: { children: ReactNode }) {
  const { session, isConfigured } = useAuth();
  const [isLocked, setIsLocked] = useState(true);
  const [vaultExists, setVaultExists] = useState(false);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [derivedKey, setDerivedKey] = useState<CryptoKey | null>(null);
  const [clipboardTimeout, setClipboardTimeoutState] = useState(30);
  const [isSyncing, setIsSyncing] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const hasSyncedForSession = useRef<string | null>(null);

  useEffect(() => {
    const storedVault = localStorage.getItem(VAULT_STORAGE_KEY);
    setVaultExists(!!storedVault);
    setBiometricEnabled(isBiometricRegistered());

    const storedSettings = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (storedSettings) {
      try {
        const settings = JSON.parse(storedSettings);
        if (settings.clipboardTimeout) {
          setClipboardTimeoutState(settings.clipboardTimeout);
        }
      } catch (e) {
        console.error("Failed to parse settings", e);
      }
    }

    isBiometricSupported().then(setBiometricSupported);
  }, []);

  // When an account session appears, reconcile the local vault with
  // whatever's already stored for this account: the remote copy wins if
  // one exists (so a new device picks up your real vault), otherwise the
  // local vault (if any) gets pushed up to seed the account.
  useEffect(() => {
    if (!session || !isConfigured) return;
    if (hasSyncedForSession.current === session.user.id) return;
    hasSyncedForSession.current = session.user.id;

    (async () => {
      setIsSyncing(true);
      try {
        const hadLocalVaultBefore = !!localStorage.getItem(VAULT_STORAGE_KEY);
        const remote = await pullRemoteVault(session.user.id);
        if (remote) {
          localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(remote));
          setVaultExists(true);
          logAuditEvent("vault_synced_from_cloud", undefined, session.user.id);
          // A vault showed up here that this browser didn't already have
          // — most likely this is a new device picking up an existing
          // account. Let the other devices know, best-effort.
          if (!hadLocalVaultBefore && session.access_token) {
            sendPushToMyDevices(
              session.access_token,
              "New sign-in detected",
              "Your vault was just accessed from a new device."
            ).catch(() => {});
          }
        } else {
          const storedVault = localStorage.getItem(VAULT_STORAGE_KEY);
          if (storedVault) {
            await pushRemoteVault(session.user.id, JSON.parse(storedVault));
            logAuditEvent("vault_synced_to_cloud", undefined, session.user.id);
          }
        }
      } finally {
        setIsSyncing(false);
      }
    })();
  }, [session, isConfigured]);

  const lockVault = () => {
    setDerivedKey(null);
    setCredentials([]);
    setIsLocked(true);
  };

  useInactivityTimer(lockVault, AUTO_LOCK_DELAY_MINUTES * 60 * 1000);

  const saveVault = async (creds: Credential[], key: CryptoKey) => {
    const vaultString = JSON.stringify(creds);
    const { iv, ciphertext } = await encryptVault(vaultString, key);
    // The salt is only generated once, on vault creation. We retrieve it from storage to re-save.
    const storedVault = JSON.parse(localStorage.getItem(VAULT_STORAGE_KEY)!);
    const encryptedVault: EncryptedVault = {
      salt: storedVault.salt,
      iv,
      ciphertext,
    };
    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(encryptedVault));

    if (session) {
      // Best-effort — sync failures shouldn't block local saves.
      pushRemoteVault(session.user.id, encryptedVault).catch(() => {});
    }
  };

  // Shared core, deliberately unlogged — unlockVault and
  // unlockWithBiometric each log their own distinct event type around
  // this, so a biometric unlock (which calls this via the recovered
  // password) doesn't also record a generic "password unlocked" entry.
  const attemptUnlock = async (password: string): Promise<boolean> => {
    const storedVault = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!storedVault) return false;

    try {
      const { salt, iv, ciphertext }: EncryptedVault = JSON.parse(storedVault);
      const saltBuffer = base64ToBuffer(salt);
      const key = await deriveKey(password, new Uint8Array(saltBuffer));
      const decryptedVault = await decryptVault(ciphertext, iv, key);

      const creds = JSON.parse(decryptedVault);
      setCredentials(creds);
      setDerivedKey(key);
      setIsLocked(false);
      return true;
    } catch (error) {
      console.error("Decryption failed:", error);
      return false;
    }
  };

  const unlockVault = async (password: string): Promise<boolean> => {
    const success = await attemptUnlock(password);
    logAuditEvent(
      success ? "vault_unlocked" : "vault_unlock_failed",
      undefined,
      session?.user.id
    );
    return success;
  };

  const unlockWithBiometric = async (): Promise<boolean> => {
    const password = await biometricUnlock();
    const success = password ? await attemptUnlock(password) : false;
    logAuditEvent(
      success ? "vault_unlocked_biometric" : "vault_unlock_biometric_failed",
      undefined,
      session?.user.id
    );
    return success;
  };

  const enableBiometric = async (password: string): Promise<BiometricEnableResult> => {
    // Verify the password actually opens this vault before wrapping it —
    // otherwise a typo here would silently brick biometric unlock later
    // (it would "succeed" at enrollment, then fail every time after).
    const storedVault = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!storedVault) return { ok: false, message: "No vault found on this device." };
    try {
      const { salt, iv, ciphertext }: EncryptedVault = JSON.parse(storedVault);
      const key = await deriveKey(password, new Uint8Array(base64ToBuffer(salt)));
      await decryptVault(ciphertext, iv, key); // throws on a wrong password
    } catch {
      return { ok: false, message: "Incorrect master password." };
    }

    const result = await registerBiometric(password);
    setBiometricEnabled(result.ok);
    if (result.ok) {
      logAuditEvent("biometric_enabled", result.mode, session?.user.id);
    }

    if (!result.ok) {
      const reasonMessages: Record<string, string> = {
        unsupported: "This browser or device doesn't support biometric unlock.",
        cancelled: "The biometric prompt was cancelled or denied.",
        "create-failed": "Couldn't create a biometric credential on this device.",
      };
      return {
        ok: false,
        message: reasonMessages[result.reason ?? ""] ?? "Couldn't enable biometric unlock on this device.",
      };
    }

    return {
      ok: true,
      message:
        result.mode === "gate"
          ? "Enabled. This device's biometrics don't support VaultLock's strongest binding (PRF), so this unlocks as a quick-unlock gate rather than a hardware-derived key — still requires a successful Face ID/fingerprint check every time."
          : undefined,
    };
  };

  const disableBiometric = () => {
    clearBiometric();
    setBiometricEnabled(false);
    logAuditEvent("biometric_disabled", undefined, session?.user.id);
  };

  const createVault = async (password: string) => {
    const salt = window.crypto.getRandomValues(new Uint8Array(16));
    const key = await deriveKey(password, salt);
    const initialVault: Credential[] = [];
    const vaultString = JSON.stringify(initialVault);

    const { iv, ciphertext } = await encryptVault(vaultString, key);
    const saltBase64 = bufferToBase64(salt);
    const encryptedVault: EncryptedVault = {
      salt: saltBase64,
      iv,
      ciphertext,
    };

    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(encryptedVault));
    setVaultExists(true);
    setCredentials(initialVault);
    setDerivedKey(key);
    setIsLocked(false);
    logAuditEvent("vault_created", undefined, session?.user.id);

    if (session) {
      pushRemoteVault(session.user.id, encryptedVault).catch(() => {});
    }
  };

  const addCredential = async (cred: Omit<Credential, "id" | "createdAt" | "updatedAt">) => {
    if (!derivedKey) return;
    const now = new Date().toISOString();
    const newCredential: Credential = {
      ...cred,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    const updatedCreds = [...credentials, newCredential];
    setCredentials(updatedCreds);
    await saveVault(updatedCreds, derivedKey);
    logAuditEvent("credential_added", newCredential.name, session?.user.id);
  };

  const updateCredential = async (cred: Credential) => {
    if (!derivedKey) return;
    const now = new Date().toISOString();
    const updatedCreds = credentials.map((c) =>
      c.id === cred.id ? { ...cred, updatedAt: now } : c
    );
    setCredentials(updatedCreds);
    await saveVault(updatedCreds, derivedKey);
    logAuditEvent("credential_updated", cred.name, session?.user.id);
  };

  const deleteCredential = async (id: string) => {
    if (!derivedKey) return;
    const deletedName = credentials.find((c) => c.id === id)?.name;
    const updatedCreds = credentials.filter((c) => c.id !== id);
    setCredentials(updatedCreds);
    await saveVault(updatedCreds, derivedKey);
    logAuditEvent("credential_deleted", deletedName, session?.user.id);
  };

  // Bulk add (CSV import) — deliberately one save + one audit entry for
  // the whole batch rather than calling addCredential in a loop, which
  // would re-encrypt and re-push the vault, and spam the audit log, once
  // per row.
  const importCredentials = async (
    creds: Omit<Credential, "id" | "createdAt" | "updatedAt">[]
  ): Promise<number> => {
    if (!derivedKey || creds.length === 0) return 0;
    const now = new Date().toISOString();
    const newCredentials: Credential[] = creds.map((c) => ({
      ...c,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    }));
    const updatedCreds = [...credentials, ...newCredentials];
    setCredentials(updatedCreds);
    await saveVault(updatedCreds, derivedKey);
    logAuditEvent("credentials_imported", `${newCredentials.length} credentials`, session?.user.id);
    return newCredentials.length;
  };

  const setClipboardTimeout = (timeout: number) => {
    setClipboardTimeoutState(timeout);
    const settings = { clipboardTimeout: timeout };
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  };

  const value = {
    isLocked,
    vaultExists,
    credentials,
    derivedKey,
    clipboardTimeout,
    isSyncing,
    syncEnabled: isConfigured,
    biometricSupported,
    biometricEnabled,
    unlockVault,
    lockVault,
    createVault,
    addCredential,
    updateCredential,
    deleteCredential,
    importCredentials,
    setClipboardTimeout,
    enableBiometric,
    disableBiometric,
    unlockWithBiometric,
  };

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault() {
  const context = useContext(VaultContext);
  if (context === undefined) {
    throw new Error("useVault must be used within a VaultProvider");
  }
  return context;
}
