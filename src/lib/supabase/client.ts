"use client";

// Browser Supabase client. Used only for:
//  1) Account auth (email/password + Google) — proves who you are.
//  2) Storing/fetching the *already-encrypted* vault blob, so it can
//     follow you to another device.
// Supabase never sees your master password or a decrypted vault — see
// (lib)/vault-sync.ts for what actually gets uploaded.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

let client: SupabaseClient | null = null;

// Lazily constructed so importing this module never throws when env vars
// are missing (e.g. during setup, or local-only usage before the user
// has created a Supabase project). Callers should check
// `isSupabaseConfigured` first and degrade gracefully.
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}
