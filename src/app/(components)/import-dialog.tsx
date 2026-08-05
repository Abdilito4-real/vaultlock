"use client";

import { useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileWarning, Loader2, Upload } from "lucide-react";
import { useVault } from "../(context)/vault-provider";
import { useToast } from "@/hooks/use-toast";
import { csvToCredentials, ImportCredential } from "../(lib)/import";

interface ImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

function dedupeKey(name: string, username?: string): string {
  return `${name.trim().toLowerCase()}|${(username ?? "").trim().toLowerCase()}`;
}

export default function ImportDialog({ isOpen, onClose }: ImportDialogProps) {
  const { credentials, importCredentials } = useVault();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<ImportCredential[]>([]);
  const [skippedRows, setSkippedRows] = useState(0);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [error, setError] = useState("");
  const [isImporting, setIsImporting] = useState(false);
  const { toast } = useToast();

  const reset = () => {
    setFileName("");
    setParsed([]);
    setSkippedRows(0);
    setError("");
    setIsImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const text = await file.text();
      const { credentials: rows, skippedRows: skipped } = csvToCredentials(text);
      if (rows.length === 0) {
        setError(
          "No credentials found in that file. Expected columns like name, url, username, password, notes."
        );
        setParsed([]);
      } else {
        setParsed(rows);
      }
      setSkippedRows(skipped);
      setFileName(file.name);
    } catch {
      setError("Couldn't read that file. Make sure it's a plain-text CSV.");
    }
  };

  const existingKeys = new Set(credentials.map((c) => dedupeKey(c.name, c.username)));
  const duplicateCount = parsed.filter((c) => existingKeys.has(dedupeKey(c.name, c.username))).length;
  const toImport = skipDuplicates
    ? parsed.filter((c) => !existingKeys.has(dedupeKey(c.name, c.username)))
    : parsed;

  const handleImport = async () => {
    setIsImporting(true);
    const count = await importCredentials(toImport);
    setIsImporting(false);
    toast({
      title: "Import complete",
      description: `Added ${count} credential${count === 1 ? "" : "s"} to your vault.`,
    });
    handleClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Import from CSV</DialogTitle>
          <DialogDescription>
            Works with VaultLock's own export, and most CSV exports from Chrome, Bitwarden,
            LastPass, and similar password managers. The file is read entirely in this browser —
            it's never uploaded anywhere.
          </DialogDescription>
        </DialogHeader>

        {parsed.length === 0 ? (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="mr-2 h-4 w-4" />
              Choose CSV file
            </Button>
            {error && (
              <p className="flex items-start gap-2 text-sm text-destructive">
                <FileWarning className="mt-0.5 h-4 w-4 shrink-0" />
                {error}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Found <strong className="text-foreground">{parsed.length}</strong> credential
              {parsed.length === 1 ? "" : "s"} in {fileName}
              {skippedRows > 0 &&
                `, skipped ${skippedRows} empty row${skippedRows === 1 ? "" : "s"}`}
              .
            </p>

            <ScrollArea className="max-h-40 rounded-md border border-border/70">
              <div className="divide-y divide-border/50">
                {parsed.slice(0, 50).map((c, i) => (
                  <div key={i} className="px-3 py-1.5 text-sm">
                    <span className="font-medium">{c.name}</span>
                    {c.username && <span className="text-muted-foreground"> — {c.username}</span>}
                  </div>
                ))}
                {parsed.length > 50 && (
                  <p className="px-3 py-1.5 text-xs text-muted-foreground">
                    and {parsed.length - 50} more…
                  </p>
                )}
              </div>
            </ScrollArea>

            {duplicateCount > 0 && (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="skip-duplicates"
                  checked={skipDuplicates}
                  onCheckedChange={(checked) => setSkipDuplicates(checked === true)}
                />
                <Label htmlFor="skip-duplicates" className="text-sm font-normal text-muted-foreground">
                  Skip {duplicateCount} that look like duplicates (same name + username already in
                  your vault)
                </Label>
              </div>
            )}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="ghost" onClick={handleClose}>
            Cancel
          </Button>
          {parsed.length > 0 && (
            <Button type="button" onClick={handleImport} disabled={isImporting || toImport.length === 0}>
              {isImporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Import {toImport.length} credential{toImport.length === 1 ? "" : "s"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
