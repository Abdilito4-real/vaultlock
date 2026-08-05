"use client";

// Syncs the *encrypted* vault blob (salt/iv/ciphertext — never plaintext,
// never the master password) to Supabase so it can be pulled down again
// on another device. See docs/supabase-setup.md for the table + RLS this
// depends on.

import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { EncryptedVault } from "./types";

export { isSupabaseConfigured as isSyncConfigured };

export async function pullRemoteVault(userId: string): Promise<EncryptedVault | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("vaults")
    .select("salt, iv, ciphertext")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) return null;
  return data as EncryptedVault;
}

export async function pushRemoteVault(
  userId: string,
  vault: EncryptedVault
): Promise<boolean> {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  const { error } = await supabase.from("vaults").upsert({
    user_id: userId,
    salt: vault.salt,
    iv: vault.iv,
    ciphertext: vault.ciphertext,
    updated_at: new Date().toISOString(),
  });

  return !error;
}
