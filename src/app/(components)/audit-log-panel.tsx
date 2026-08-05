"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "../(context)/auth-provider";
import {
  AuditEvent,
  AuditEventType,
  clearCloudAuditEvents,
  clearLocalAuditEvents,
  getLocalAuditEvents,
  pullAuditEvents,
} from "../(lib)/audit";
import {
  BellRing,
  CloudDownload,
  CloudUpload,
  Download,
  FilePenLine,
  Fingerprint,
  Loader2,
  LogIn,
  LogOut,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  type LucideIcon,
} from "lucide-react";

interface AuditLogPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const EVENT_META: Record<AuditEventType, { label: string; icon: LucideIcon; destructive?: boolean }> = {
  vault_created: { label: "Vault created", icon: ShieldCheck },
  vault_unlocked: { label: "Vault unlocked", icon: Unlock },
  vault_unlock_failed: { label: "Failed unlock attempt", icon: ShieldAlert, destructive: true },
  vault_unlocked_biometric: { label: "Unlocked with biometrics", icon: Fingerprint },
  vault_unlock_biometric_failed: { label: "Failed biometric unlock", icon: ShieldAlert, destructive: true },
  biometric_enabled: { label: "Biometric unlock enabled", icon: Fingerprint },
  biometric_disabled: { label: "Biometric unlock disabled", icon: Fingerprint },
  credential_added: { label: "Credential added", icon: PlusCircle },
  credential_updated: { label: "Credential updated", icon: FilePenLine },
  credential_deleted: { label: "Credential deleted", icon: Trash2 },
  credentials_imported: { label: "Credentials imported", icon: Upload },
  vault_exported: { label: "Vault exported", icon: Download },
  account_signed_in: { label: "Signed in", icon: LogIn },
  account_signed_out: { label: "Signed out", icon: LogOut },
  vault_synced_from_cloud: { label: "Vault synced to this device", icon: CloudDownload },
  vault_synced_to_cloud: { label: "Vault synced to your account", icon: CloudUpload },
  test_notification_sent: { label: "Test notification sent", icon: BellRing },
};

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffSec = Math.round(diffMs / 1000);
  if (diffSec < 5) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.round(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.round(diffHour / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function AuditLogPanel({ isOpen, onClose }: AuditLogPanelProps) {
  const { session } = useAuth();
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIsLoading(true);
    (async () => {
      const list = session ? await pullAuditEvents(session.user.id) : getLocalAuditEvents();
      setEvents(list);
      setIsLoading(false);
    })();
  }, [isOpen, session]);

  const handleClear = async () => {
    clearLocalAuditEvents();
    if (session) await clearCloudAuditEvents(session.user.id);
    setEvents([]);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Activity log</DialogTitle>
          <DialogDescription>
            {session
              ? "Recent security-relevant activity across every device on your account."
              : "Recent security-relevant activity on this device."}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[55vh]">
          <div className="space-y-1 pr-3">
            {isLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : events.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No activity recorded yet.
              </p>
            ) : (
              events.map((event) => {
                const meta = EVENT_META[event.type] ?? { label: event.type, icon: ShieldCheck };
                const Icon = meta.icon;
                return (
                  <div key={event.id} className="flex items-start gap-3 rounded-lg px-2 py-2">
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                        meta.destructive ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug">
                        {meta.label}
                        {event.detail && (
                          <span className="text-muted-foreground"> — {event.detail}</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {event.device} · {formatRelativeTime(event.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>

        {events.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleClear}
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="mr-2 h-3.5 w-3.5" />
            Clear log
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
