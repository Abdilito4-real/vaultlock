"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { generatePassword } from "../(lib)/crypto";
import { ClipboardCopy, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface PasswordGeneratorProps {
  isOpen: boolean;
  onClose: () => void;
  onPasswordGenerated: (password: string) => void;
}

export default function PasswordGenerator({
  isOpen,
  onClose,
  onPasswordGenerated,
}: PasswordGeneratorProps) {
  const [length, setLength] = useState(16);
  const [useUppercase, setUseUppercase] = useState(true);
  const [useLowercase, setUseLowercase] = useState(true);
  const [useNumbers, setUseNumbers] = useState(true);
  const [useSymbols, setUseSymbols] = useState(true);
  const [generatedPassword, setGeneratedPassword] = useState("");
  const { toast } = useToast();

  const handleGenerate = () => {
    if (!useUppercase && !useLowercase && !useNumbers && !useSymbols) {
      toast({
        title: "Invalid selection",
        description: "Please select at least one character type.",
        variant: "destructive",
      });
      return;
    }
    const newPassword = generatePassword(
      length,
      useUppercase,
      useLowercase,
      useNumbers,
      useSymbols
    );
    setGeneratedPassword(newPassword);
  };
  
  const handleCopy = () => {
    if (!generatedPassword) return;
    navigator.clipboard.writeText(generatedPassword);
    toast({ title: "Password Copied", description: "Generated password copied to clipboard." });
  }

  const handleUsePassword = () => {
    onPasswordGenerated(generatedPassword);
  };

  // Generate a password on initial open
  useState(() => {
    if (isOpen) {
      handleGenerate();
    }
  });


  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Password Generator</DialogTitle>
          <DialogDescription>
            Create a strong, random password.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="relative">
            <Input
              readOnly
              value={generatedPassword}
              className="pr-20 font-mono"
            />
            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex gap-1">
                <Button type="button" variant="ghost" size="icon" onClick={handleGenerate}>
                    <RefreshCw className="h-4 w-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" onClick={handleCopy}>
                    <ClipboardCopy className="h-4 w-4" />
                </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Length: {length}</Label>
            <Slider
              value={[length]}
              onValueChange={(val) => setLength(val[0])}
              min={8}
              max={64}
              step={1}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="uppercase"
                checked={useUppercase}
                onCheckedChange={(checked) => setUseUppercase(!!checked)}
              />
              <Label htmlFor="uppercase">Uppercase (A-Z)</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="lowercase"
                checked={useLowercase}
                onCheckedChange={(checked) => setUseLowercase(!!checked)}
              />
              <Label htmlFor="lowercase">Lowercase (a-z)</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="numbers"
                checked={useNumbers}
                onCheckedChange={(checked) => setUseNumbers(!!checked)}
              />
              <Label htmlFor="numbers">Numbers (0-9)</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="symbols"
                checked={useSymbols}
                onCheckedChange={(checked) => setUseSymbols(!!checked)}
              />
              <Label htmlFor="symbols">Symbols (!@#...)</Label>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleUsePassword} disabled={!generatedPassword}>
            Use Password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
