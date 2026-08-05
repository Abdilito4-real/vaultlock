"use client";

// A short PIN that gates exporting your vault to a file, separate from
// your master password. This is a local UX safeguard, not a second
// encryption layer: the export itself is only as protected as the file
// you save it to. The PIN is hashed with PBKDF2 before it's stored, and
// only the hash ever touches localStorage.

import { bufferToBase64, base64ToBuffer } from "./crypto";

const PIN_STORAGE_KEY = "vaultlock-export-pin";
const PIN_ITERATIONS = 200000;

interface StoredPin {
  salt: string;
  hash: string;
}

export function pinExists(): boolean {
  if (typeof window === "undefined") return false;
  return !!localStorage.getItem(PIN_STORAGE_KEY);
}

async function hashPin(pin: string, salt: Uint8Array): Promise<string> {
  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await window.crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PIN_ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return bufferToBase64(bits);
}

export async function setPin(pin: string): Promise<void> {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const hash = await hashPin(pin, salt);
  const stored: StoredPin = { salt: bufferToBase64(salt), hash };
  localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(stored));
}

export async function verifyPin(pin: string): Promise<boolean> {
  const stored = localStorage.getItem(PIN_STORAGE_KEY);
  if (!stored) return false;
  const { salt, hash }: StoredPin = JSON.parse(stored);
  const saltBuffer = new Uint8Array(base64ToBuffer(salt));
  const candidateHash = await hashPin(pin, saltBuffer);
  return candidateHash === hash;
}

export function clearPin(): void {
  localStorage.removeItem(PIN_STORAGE_KEY);
}
