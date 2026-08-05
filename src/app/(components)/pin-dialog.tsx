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
import { Label } from "@/components/ui/label";
import { ShieldCheck, Loader2 } from "lucide-react";
import { pinExists, setPin, verifyPin } from "../(lib)/pin";
import { noAutofillProps } from "../(lib)/no-autofill";

interface PinDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: () => void;
}

const PIN_LENGTH = 6;

export default function PinDialog({ isOpen, onClose, onVerified }: PinDialogProps) {
  const needsSetup = !pinExists();
  const [pin, setPinValue] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const reset = () => {
    setPinValue("");
    setConfirmPin("");
    setError("");
    setIsLoading(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!/^\d{4,8}$/.test(pin)) {
      setError(`PIN must be ${PIN_LENGTH} digits (4-8 accepted).`);
      return;
    }

    setIsLoading(true);
    try {
      if (needsSetup) {
        if (pin !== confirmPin) {
          setError("PINs do not match.");
          return;
        }
        await setPin(pin);
        onVerified();
        handleClose();
      } else {
        const ok = await verifyPin(pin);
        if (!ok) {
          setError("Incorrect PIN. Please try again.");
          return;
        }
        onVerified();
        handleClose();
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-sm border-primary/20">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <DialogTitle className="text-center font-headline">
            {needsSetup ? "Set an export PIN" : "Confirm export PIN"}
          </DialogTitle>
          <DialogDescription className="text-center">
            {needsSetup
              ? "Create a short PIN that will be required every time you export your vault, on this or any device you unlock it on."
              : "Enter your export PIN to unlock this download."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pin" className="sr-only">
              PIN
            </Label>
            <Input
              id="pin"
              inputMode="numeric"
              placeholder="••••••"
              value={pin}
              onChange={(e) => setPinValue(e.target.value.replace(/\D/g, "").slice(0, 8))}
              className="text-center text-2xl tracking-[0.5em] font-code h-14"
              autoFocus
              required
              {...noAutofillProps}
            />
          </div>
          {needsSetup && (
            <div className="space-y-2">
              <Label htmlFor="confirm-pin" className="sr-only">
                Confirm PIN
              </Label>
              <Input
                id="confirm-pin"
                inputMode="numeric"
                placeholder="Confirm PIN"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 8))}
                className="text-center text-2xl tracking-[0.5em] font-code h-14"
                required
                {...noAutofillProps}
              />
            </div>
          )}
          {error && <p className="text-sm text-destructive text-center">{error}</p>}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="ghost" onClick={handleClose} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading} className="w-full sm:w-auto">
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {needsSetup ? "Save PIN & continue" : "Unlock export"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
