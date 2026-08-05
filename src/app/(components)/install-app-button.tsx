"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Download, Share, X, MoreVertical } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type HelpVariant = "ios" | "android" | "desktop" | null;

// A floating "Install app" pill, always available (unless already
// running standalone). Chrome/Edge/Android get the native install
// prompt via beforeinstallprompt when it's ready; everyone else —
// including Chrome/Edge *before* that event has fired, which can take a
// few seconds or never happen depending on engagement heuristics — gets
// plain-language instructions instead of the button just vanishing.
export default function InstallAppButton() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(true);
  const [helpVariant, setHelpVariant] = useState<HelpVariant>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent;
    if (/iphone|ipad|ipod/i.test(ua)) {
      setHelpVariant("ios");
    } else if (/android/i.test(ua)) {
      setHelpVariant("android");
    } else {
      setHelpVariant("desktop");
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);

    const installedHandler = () => setIsStandalone(true);
    window.addEventListener("appinstalled", installedHandler);

    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installedHandler);
    };
  }, []);

  if (isStandalone || dismissed) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } else {
      setShowHelp(true);
    }
  };

  return (
    <>
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-1 sm:bottom-6 sm:right-6">
        <Button
          variant="outline"
          size="sm"
          onClick={handleClick}
          className="ring-glow bg-card/90 shadow-lg backdrop-blur-sm"
        >
          <Download className="mr-2 h-4 w-4" />
          Install app
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 bg-card/90 text-muted-foreground shadow-lg backdrop-blur-sm"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss install prompt"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>

      <Dialog open={showHelp} onOpenChange={setShowHelp}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Install VaultLock</DialogTitle>
            {helpVariant === "ios" && (
              <DialogDescription className="flex items-center gap-1.5 pt-2 text-foreground">
                Tap <Share className="h-4 w-4 shrink-0" /> in Safari's toolbar, then choose{" "}
                <strong className="font-medium">Add to Home Screen</strong>.
              </DialogDescription>
            )}
            {helpVariant === "android" && (
              <DialogDescription className="flex items-center gap-1.5 pt-2 text-foreground">
                Open the <MoreVertical className="h-4 w-4 shrink-0" /> menu in your browser, then
                choose <strong className="font-medium">Install app</strong> (or{" "}
                <strong className="font-medium">Add to Home screen</strong>).
              </DialogDescription>
            )}
            {helpVariant === "desktop" && (
              <DialogDescription className="pt-2 text-foreground">
                In Chrome or Edge, click the install icon at the right edge of the address bar
                (it looks like a monitor with a down arrow), or open the browser menu and choose{" "}
                <strong className="font-medium">Install VaultLock…</strong>. If neither shows up,
                your browser may not support installable apps yet — Chrome, Edge, and most
                Chromium-based browsers do.
              </DialogDescription>
            )}
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </>
  );
}
