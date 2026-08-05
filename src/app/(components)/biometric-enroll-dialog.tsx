"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Fingerprint, KeyRound, Loader2 } from "lucide-react";
import { useVault } from "../(context)/vault-provider";
import { useToast } from "@/hooks/use-toast";

interface BiometricEnrollDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

// Turning biometric unlock ON from Settings — unlike the checkbox offered
// right after unlocking with your password — doesn't already have your
// master password in hand, so we ask for it once here to link it to this
// device's biometrics.
export default function BiometricEnrollDialog({ isOpen, onClose }: BiometricEnrollDialogProps) {
  const { enableBiometric } = useVault();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleClose = () => {
    setPassword("");
    setError("");
    setIsLoading(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    const result = await enableBiometric(password);
    setIsLoading(false);
    if (!result.ok) {
      setError(result.message ?? "Couldn't enable biometric unlock on this device.");
      return;
    }
    toast({
      title: "Biometric unlock enabled",
      description: result.message ?? "You can now unlock this vault with your device's biometrics.",
    });
    handleClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Fingerprint className="h-5 w-5" />
          </div>
          <DialogTitle className="text-center font-headline">Enable biometric unlock</DialogTitle>
          <DialogDescription className="text-center">
            Confirm your master password once to link it to this device's Face ID / fingerprint.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="password"
              placeholder="Master password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-9 font-code tracking-wide"
              autoFocus
              required
              aria-label="Master password"
            />
          </div>
          {error && <p className="text-center text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="ghost" onClick={handleClose} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !password} className="w-full sm:w-auto">
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Enable
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
