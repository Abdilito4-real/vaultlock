"use client";

// Biometric unlock (Windows Hello / Touch ID / Android biometrics) via
// WebAuthn.
//
// There is no server in this design, so this isn't "sign in with your
// fingerprint" in the account sense — it's a local convenience that
// skips retyping your master password on *this* device, implemented the
// same way native password managers do it.
//
// Two modes, depending on what the platform authenticator actually
// supports:
//
// - "prf" (preferred): the authenticator's WebAuthn PRF extension gives
//   us a stable secret derived from the biometric itself, which we use
//   as the key to wrap the master password. The wrapped password is
//   useless without a successful assertion from that exact authenticator
//   — there's no key material sitting in localStorage that alone could
//   decrypt it.
// - "gate" (fallback): PRF isn't available — this is common on Windows
//   Hello depending on Chrome/Windows version. We still require a
//   successful biometric assertion (userVerification: "required") before
//   attempting to unwrap the password, but the wrapping key itself has
//   to live in localStorage since there's no hardware-derived secret to
//   use instead. That's strictly weaker than "prf" (anyone with access
//   to this browser's local storage could unwrap it directly, bypassing
//   the biometric prompt) — it's a convenience/UX gate, not an
//   additional cryptographic barrier.
//
// Either way, vault decryption itself still authenticates the ciphertext
// via AES-GCM, so a tampered or wrong-device record simply fails closed.

import { bufferToBase64, base64ToBuffer } from "./crypto";

const BIOMETRIC_STORAGE_KEY = "vaultlock-biometric";
const RP_NAME = "VaultLock";

interface StoredBiometricPrf {
  mode: "prf";
  credentialId: string; // base64
  prfSalt: string; // base64, the fixed PRF eval input for this credential
  iv: string; // base64, AES-GCM iv used to wrap the password
  wrapped: string; // base64, the wrapped (encrypted) master password
}

interface StoredBiometricGate {
  mode: "gate";
  credentialId: string; // base64
  gateKey: string; // base64, raw AES-256 key material (see "gate" note above)
  iv: string;
  wrapped: string;
}

type StoredBiometric = StoredBiometricPrf | StoredBiometricGate;

export type BiometricFailureReason =
  | "unsupported"
  | "cancelled"
  | "create-failed"
  | "no-record";

export interface BiometricRegisterResult {
  ok: boolean;
  mode?: "prf" | "gate";
  reason?: BiometricFailureReason;
}

export async function isBiometricSupported(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!window.PublicKeyCredential) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function isBiometricRegistered(): boolean {
  if (typeof window === "undefined") return false;
  return !!localStorage.getItem(BIOMETRIC_STORAGE_KEY);
}

export function clearBiometric(): void {
  localStorage.removeItem(BIOMETRIC_STORAGE_KEY);
}

async function importAesKey(raw: ArrayBuffer): Promise<CryptoKey> {
  return window.crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

async function wrapPassword(
  key: CryptoKey,
  password: string
): Promise<{ iv: string; wrapped: string }> {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(password)
  );
  return { iv: bufferToBase64(iv.buffer), wrapped: bufferToBase64(ciphertext) };
}

export async function registerBiometric(password: string): Promise<BiometricRegisterResult> {
  if (!(await isBiometricSupported())) return { ok: false, reason: "unsupported" };

  const userId = window.crypto.getRandomValues(new Uint8Array(16));
  const challenge = window.crypto.getRandomValues(new Uint8Array(32));
  const prfSalt = window.crypto.getRandomValues(new Uint8Array(32));

  let credential: PublicKeyCredential | null = null;
  try {
    credential = (await navigator.credentials.create({
      publicKey: {
        rp: { name: RP_NAME },
        user: { id: userId, name: "vaultlock-device", displayName: "VaultLock device unlock" },
        challenge,
        pubKeyCredParams: [
          { type: "public-key", alg: -7 }, // ES256
          { type: "public-key", alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "required",
        },
        extensions: { prf: {} } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
  } catch (err) {
    console.warn("[vaultlock] biometric registration was cancelled or denied:", err);
    return { ok: false, reason: "cancelled" };
  }
  if (!credential) return { ok: false, reason: "create-failed" };

  const extResults = credential.getClientExtensionResults() as any;
  const prfEnabled = !!extResults?.prf?.enabled;

  if (prfEnabled) {
    let assertion: PublicKeyCredential | null = null;
    try {
      assertion = (await navigator.credentials.get({
        publicKey: {
          challenge: window.crypto.getRandomValues(new Uint8Array(32)),
          allowCredentials: [{ id: credential.rawId, type: "public-key" }],
          userVerification: "required",
          extensions: { prf: { eval: { first: prfSalt } } } as AuthenticationExtensionsClientInputs,
        },
      })) as PublicKeyCredential | null;
    } catch (err) {
      console.warn("[vaultlock] PRF assertion after create() failed:", err);
    }
    const assertionExt = assertion?.getClientExtensionResults() as any;
    const secret: ArrayBuffer | undefined = assertionExt?.prf?.results?.first;

    if (secret) {
      const wrapKey = await importAesKey(secret);
      const { iv, wrapped } = await wrapPassword(wrapKey, password);
      const record: StoredBiometricPrf = {
        mode: "prf",
        credentialId: bufferToBase64(credential.rawId),
        prfSalt: bufferToBase64(prfSalt.buffer),
        iv,
        wrapped,
      };
      localStorage.setItem(BIOMETRIC_STORAGE_KEY, JSON.stringify(record));
      return { ok: true, mode: "prf" };
    }
    console.warn(
      "[vaultlock] authenticator advertised PRF support but returned no secret; falling back to gate mode"
    );
  } else {
    console.warn(
      "[vaultlock] this authenticator doesn't support the WebAuthn PRF extension; falling back to gate mode"
    );
  }

  // Fallback: the credential itself was created successfully (the user
  // did complete a biometric prompt), there's just no PRF secret to wrap
  // the password with. See the "gate" note at the top of this file.
  const gateKeyBytes = window.crypto.getRandomValues(new Uint8Array(32));
  const wrapKey = await importAesKey(gateKeyBytes.buffer);
  const { iv, wrapped } = await wrapPassword(wrapKey, password);
  const record: StoredBiometricGate = {
    mode: "gate",
    credentialId: bufferToBase64(credential.rawId),
    gateKey: bufferToBase64(gateKeyBytes.buffer),
    iv,
    wrapped,
  };
  localStorage.setItem(BIOMETRIC_STORAGE_KEY, JSON.stringify(record));
  return { ok: true, mode: "gate" };
}

// Prompts for biometric verification and returns the unwrapped master
// password on success, or null if unavailable/cancelled/failed.
export async function unlockWithBiometric(): Promise<string | null> {
  const stored = localStorage.getItem(BIOMETRIC_STORAGE_KEY);
  if (!stored) return null;
  const record: StoredBiometric = JSON.parse(stored);

  if (record.mode === "gate") {
    try {
      await navigator.credentials.get({
        publicKey: {
          challenge: window.crypto.getRandomValues(new Uint8Array(32)),
          allowCredentials: [{ id: base64ToBuffer(record.credentialId), type: "public-key" }],
          userVerification: "required",
        },
      });
    } catch (err) {
      console.warn("[vaultlock] biometric gate assertion failed:", err);
      return null;
    }
    try {
      const wrapKey = await importAesKey(base64ToBuffer(record.gateKey));
      const decrypted = await window.crypto.subtle.decrypt(
        { name: "AES-GCM", iv: base64ToBuffer(record.iv) },
        wrapKey,
        base64ToBuffer(record.wrapped)
      );
      return new TextDecoder().decode(decrypted);
    } catch {
      return null;
    }
  }

  // "prf" mode
  let assertion: PublicKeyCredential | null = null;
  try {
    assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: window.crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ id: base64ToBuffer(record.credentialId), type: "public-key" }],
        userVerification: "required",
        extensions: {
          prf: { eval: { first: base64ToBuffer(record.prfSalt) } },
        } as AuthenticationExtensionsClientInputs,
      },
    })) as PublicKeyCredential | null;
  } catch (err) {
    console.warn("[vaultlock] biometric PRF assertion failed:", err);
    return null;
  }
  if (!assertion) return null;

  const assertionExt = assertion.getClientExtensionResults() as any;
  const secret: ArrayBuffer | undefined = assertionExt?.prf?.results?.first;
  if (!secret) return null;

  try {
    const wrapKey = await importAesKey(secret);
    const decrypted = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: base64ToBuffer(record.iv) },
      wrapKey,
      base64ToBuffer(record.wrapped)
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return null; // wrong device/authenticator produced a different secret
  }
}
