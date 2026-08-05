"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useVault } from "../(context)/vault-provider";
import { useAuth } from "../(context)/auth-provider";
import CredentialForm from "./credential-form";
import { Wordmark } from "./brand";
import PinDialog from "./pin-dialog";
import BiometricEnrollDialog from "./biometric-enroll-dialog";
import AuditLogPanel from "./audit-log-panel";
import ImportDialog from "./import-dialog";
import {
  Lock,
  PlusCircle,
  Download,
  Upload,
  Pencil,
  Check,
  Fingerprint,
  LogOut,
  LogIn,
  CloudUpload,
  BellRing,
  History,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { exportCredentialsAsCSV } from "../(lib)/export";
import { useToast } from "@/hooks/use-toast";
import { getInitials, getProfile, saveProfile } from "../(lib)/profile";
import {
  isPushSupported,
  isPushSubscribed,
  subscribeToPush,
  unsubscribeFromPush,
  sendPushToMyDevices,
} from "../(lib)/push";
import { logAuditEvent } from "../(lib)/audit";

export default function AppHeader() {
  const {
    lockVault,
    clipboardTimeout,
    setClipboardTimeout,
    credentials,
    biometricSupported,
    biometricEnabled,
    disableBiometric,
    syncEnabled,
  } = useVault();
  const { session, signOut, userEmail, requestAuthScreen } = useAuth();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isPinOpen, setIsPinOpen] = useState(false);
  const [isBiometricEnrollOpen, setIsBiometricEnrollOpen] = useState(false);
  const [isAuditLogOpen, setIsAuditLogOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [name, setName] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [isPushLoading, setIsPushLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setName(getProfile().name);
    setPushSupported(isPushSupported());
    isPushSubscribed().then(setPushEnabled);
  }, []);

  const handleSaveName = () => {
    saveProfile({ name: name.trim() });
    setIsEditingName(false);
  };

  const handleExport = () => {
    exportCredentialsAsCSV(credentials);
    logAuditEvent("vault_exported", `${credentials.length} credentials`, session?.user.id);
    toast({
      title: "Export complete",
      description: `Exported ${credentials.length} credential${
        credentials.length === 1 ? "" : "s"
      } to a CSV file.`,
    });
  };

  const handleTogglePush = async (checked: boolean) => {
    if (!session) return;
    setIsPushLoading(true);
    const ok = checked ? await subscribeToPush(session.user.id) : await (unsubscribeFromPush().then(() => true));
    setPushEnabled(checked && ok);
    if (checked && !ok) {
      toast({
        title: "Couldn't enable notifications",
        description: "Check your browser's notification permission and try again.",
        variant: "destructive",
      });
    }
    setIsPushLoading(false);
  };

  const handleTestNotification = async () => {
    if (!session?.access_token) return;
    await sendPushToMyDevices(session.access_token, "VaultLock", "This is a test notification 🔔");
    logAuditEvent("test_notification_sent", undefined, session.user.id);
    toast({ title: "Test notification sent", description: "Check your other signed-in devices." });
  };

  const displayName = name.trim();

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/60 p-3 shadow-sm backdrop-blur-sm sm:p-4">
        <Wordmark className="h-8 w-auto sm:h-9" />
        <div className="flex flex-1 items-center justify-end gap-1.5 sm:flex-none sm:gap-2">
          <Button onClick={() => setIsFormOpen(true)} size="sm">
            <PlusCircle className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Add credential</span>
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                disabled={credentials.length === 0}
              >
                <Download className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Export</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Export vault data</AlertDialogTitle>
                <AlertDialogDescription>
                  This downloads a CSV file with all {credentials.length}{" "}
                  credential{credentials.length === 1 ? "" : "s"}, including{" "}
                  <strong className="text-foreground">unencrypted passwords</strong>. You'll be
                  asked for your export PIN next, then the file saves to this device only — keep
                  it somewhere safe and delete it once you're done with it.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    // Deferred: opening the PIN dialog in the same tick
                    // the AlertDialog closes can race Radix's cleanup and
                    // leave <body> stuck at pointer-events:none. Letting
                    // the close finish first avoids it.
                    setTimeout(() => setIsPinOpen(true), 200);
                  }}
                >
                  Continue
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Button variant="outline" size="sm" onClick={() => setIsImportOpen(true)}>
            <Upload className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Import</span>
          </Button>

          <Popover>
            <PopoverTrigger asChild>
              <button
                className="flex items-center gap-2 rounded-full py-1 pl-1 pr-1 transition-colors hover:bg-secondary sm:pr-3"
                aria-label="Profile"
              >
                <Avatar className="h-8 w-8 border border-primary/30">
                  <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                    {getInitials(displayName)}
                  </AvatarFallback>
                </Avatar>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-[calc(100vw-2rem)] max-w-sm sm:w-80" align="end">
              <div className="grid gap-5">
                <div className="flex items-center gap-3">
                  <Avatar className="h-11 w-11 border border-primary/30">
                    <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                      {getInitials(displayName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    {isEditingName ? (
                      <div className="flex items-center gap-2">
                        <Input
                          autoFocus
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
                          placeholder="Your name"
                          className="h-8"
                        />
                        <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={handleSaveName}>
                          <Check className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <p className="font-medium leading-none">
                          {displayName || "Add your name"}
                        </p>
                        <button
                          onClick={() => setIsEditingName(true)}
                          className="text-muted-foreground transition-colors hover:text-foreground"
                          aria-label="Edit name"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {session ? userEmail : "Local profile · this device"}
                    </p>
                  </div>
                </div>

                <Separator />

                <div className="space-y-2">
                  <h4 className="font-medium leading-none">Account &amp; sync</h4>
                  {syncEnabled && session ? (
                    <div className="flex items-center justify-between">
                      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <CloudUpload className="h-3.5 w-3.5" />
                        Synced to your account
                      </p>
                      <Button variant="ghost" size="sm" onClick={signOut}>
                        <LogOut className="mr-1.5 h-3.5 w-3.5" />
                        Sign out
                      </Button>
                    </div>
                  ) : syncEnabled ? (
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm text-muted-foreground">
                        Not signed in — this vault stays on this device only.
                      </p>
                      <Button variant="outline" size="sm" className="shrink-0" onClick={requestAuthScreen}>
                        <LogIn className="mr-1.5 h-3.5 w-3.5" />
                        Sign in
                      </Button>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Not signed in — this vault stays on this device only.
                    </p>
                  )}
                </div>

                {biometricSupported && (
                  <>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <Label htmlFor="biometric-toggle" className="flex items-center gap-1.5">
                        <Fingerprint className="h-3.5 w-3.5" />
                        Biometric unlock
                      </Label>
                      <Switch
                        id="biometric-toggle"
                        checked={biometricEnabled}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setIsBiometricEnrollOpen(true);
                          } else {
                            disableBiometric();
                            toast({ title: "Biometric unlock turned off" });
                          }
                        }}
                      />
                    </div>
                    {biometricEnabled && (
                      <p className="-mt-1 text-xs text-muted-foreground">
                        Unlocks this vault with your device's Face ID / fingerprint.
                      </p>
                    )}
                  </>
                )}

                {pushSupported && syncEnabled && session && (
                  <>
                    <Separator />
                    <div className="flex items-center justify-between">
                      <Label htmlFor="push-toggle" className="flex items-center gap-1.5">
                        <BellRing className="h-3.5 w-3.5" />
                        Push notifications
                      </Label>
                      <Switch
                        id="push-toggle"
                        checked={pushEnabled}
                        disabled={isPushLoading}
                        onCheckedChange={handleTogglePush}
                      />
                    </div>
                    {pushEnabled && (
                      <Button variant="outline" size="sm" className="w-full" onClick={handleTestNotification}>
                        Send test notification
                      </Button>
                    )}
                  </>
                )}

                <Separator />

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => setIsAuditLogOpen(true)}
                >
                  <History className="mr-2 h-3.5 w-3.5" />
                  View activity log
                </Button>

                <Separator />

                <div className="space-y-2">
                  <h4 className="font-medium leading-none">Settings</h4>
                  <p className="text-sm text-muted-foreground">
                    Adjust application settings.
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="clipboard-timeout">
                    Clipboard clear timeout ({clipboardTimeout}s)
                  </Label>
                  <Slider
                    id="clipboard-timeout"
                    min={5}
                    max={60}
                    step={5}
                    value={[clipboardTimeout]}
                    onValueChange={(value) => setClipboardTimeout(value[0])}
                  />
                </div>
              </div>
            </PopoverContent>
          </Popover>

          <Button variant="destructive" size="sm" onClick={lockVault}>
            <Lock className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Lock vault</span>
          </Button>
        </div>
      </header>
      <CredentialForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
      />
      <PinDialog
        isOpen={isPinOpen}
        onClose={() => setIsPinOpen(false)}
        onVerified={handleExport}
      />
      <BiometricEnrollDialog
        isOpen={isBiometricEnrollOpen}
        onClose={() => setIsBiometricEnrollOpen(false)}
      />
      <AuditLogPanel isOpen={isAuditLogOpen} onClose={() => setIsAuditLogOpen(false)} />
      <ImportDialog isOpen={isImportOpen} onClose={() => setIsImportOpen(false)} />
    </>
  );
}
