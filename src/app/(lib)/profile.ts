"use client";

// Local-only profile metadata (display name, initials colour, etc).
// This is NOT part of the encrypted vault — it's just a display label
// stored in this browser, on this device. It never leaves localStorage.

const PROFILE_STORAGE_KEY = "vaultlock-profile";

export interface Profile {
  name: string;
}

export function getProfile(): Profile {
  if (typeof window === "undefined") return { name: "" };
  try {
    const stored = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!stored) return { name: "" };
    return JSON.parse(stored);
  } catch {
    return { name: "" };
  }
}

export function saveProfile(profile: Profile) {
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return (first + last).toUpperCase();
}
