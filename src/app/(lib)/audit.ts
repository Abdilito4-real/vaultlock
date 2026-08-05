"use client";

// Security activity log — a non-secret trail of what happened to your
// vault and when, so you can spot something you didn't do (an unlock
// attempt you don't recognize, a device you didn't sign in from).
// Always kept locally; additionally synced to Supabase (best-effort)
// when signed in, so the log covers every device on your account, not
// just this one. Entries never contain a password, a username, or your
// master password — only event type, an optional non-secret label (a
// credential's name, an email), a device description, and a timestamp.

import { getSupabaseClient } from "@/lib/supabase/client";

export type AuditEventType =
  | "vault_created"
  | "vault_unlocked"
  | "vault_unlock_failed"
  | "vault_unlocked_biometric"
  | "vault_unlock_biometric_failed"
  | "biometric_enabled"
  | "biometric_disabled"
  | "credential_added"
  | "credential_updated"
  | "credential_deleted"
  | "credentials_imported"
  | "vault_exported"
  | "account_signed_in"
  | "account_signed_out"
  | "vault_synced_from_cloud"
  | "vault_synced_to_cloud"
  | "test_notification_sent";

export interface AuditEvent {
  id: string;
  type: AuditEventType;
  detail?: string;
  device: string;
  createdAt: string; // ISO 8601
}

const AUDIT_LOG_KEY = "vaultlock-audit-log";
const MAX_LOCAL_EVENTS = 300;
const CLOUD_FETCH_LIMIT = 100;

export function getDeviceLabel(): string {
  if (typeof window === "undefined") return "Unknown device";
  const ua = window.navigator.userAgent;

  let browser = "a browser";
  if (/edg/i.test(ua)) browser = "Edge";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/firefox/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua)) browser = "Safari";

  let os = "an unknown device";
  if (/windows/i.test(ua)) os = "Windows";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/mac os/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  return `${browser} on ${os}`;
}

export function getLocalAuditEvents(): AuditEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem(AUDIT_LOG_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

export function clearLocalAuditEvents(): void {
  localStorage.removeItem(AUDIT_LOG_KEY);
}

async function pushAuditEvent(userId: string, event: AuditEvent): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    await supabase.from("audit_log").insert({
      id: event.id,
      user_id: userId,
      event_type: event.type,
      detail: event.detail ?? null,
      device: event.device,
      created_at: event.createdAt,
    });
  } catch {
    // Best-effort — a failed sync of the audit log itself shouldn't
    // surface as a user-facing error.
  }
}

// Records an event locally (always) and, if signed in, best-effort
// mirrors it to Supabase so it shows up in the log on every device.
export function logAuditEvent(
  type: AuditEventType,
  detail?: string,
  userId?: string | null
): void {
  const event: AuditEvent = {
    id: crypto.randomUUID(),
    type,
    detail,
    device: getDeviceLabel(),
    createdAt: new Date().toISOString(),
  };

  const events = getLocalAuditEvents();
  events.unshift(event);
  if (events.length > MAX_LOCAL_EVENTS) events.length = MAX_LOCAL_EVENTS;
  localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(events));

  if (userId) {
    pushAuditEvent(userId, event).catch(() => {});
  }
}

export async function pullAuditEvents(userId: string): Promise<AuditEvent[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("audit_log")
    .select("id, event_type, detail, device, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(CLOUD_FETCH_LIMIT);

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    type: row.event_type as AuditEventType,
    detail: row.detail ?? undefined,
    device: row.device,
    createdAt: row.created_at,
  }));
}

export async function clearCloudAuditEvents(userId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    await supabase.from("audit_log").delete().eq("user_id", userId);
  } catch {
    // best-effort
  }
}
