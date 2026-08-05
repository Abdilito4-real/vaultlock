"use client";

import { useState } from "react";
import { Credential } from "../(lib)/types";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { useVault } from "../(context)/vault-provider";
import {
  ClipboardCopy,
  ClipboardCheck,
  Trash2,
  FilePenLine,
} from "lucide-react";
import CredentialForm from "./credential-form";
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
import { useToast } from "@/hooks/use-toast";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface CredentialItemProps {
  credential: Credential;
  // "row" renders as a <tr> for the desktop table; "card" renders as a
  // standalone block for the small-screen list. Same data, same
  // handlers — only the wrapping markup differs.
  variant?: "row" | "card";
}

export default function CredentialItem({ credential, variant = "row" }: CredentialItemProps) {
  const { deleteCredential, clipboardTimeout } = useVault();
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleCopy = () => {
    if (!credential.password) return;
    navigator.clipboard.writeText(credential.password);
    setCopied(true);
    toast({
      title: "Password Copied",
      description: `The password has been copied to your clipboard. It will be cleared in ${clipboardTimeout} seconds.`,
    });
    setTimeout(() => setCopied(false), 2000);
    setTimeout(() => {
        if (document.hasFocus()) {
            navigator.clipboard.writeText(' ').then(() => {
                 toast({ title: "Clipboard Cleared", description: "Your clipboard has been cleared for security." });
            });
        }
    }, clipboardTimeout * 1000);
  };

  const handleDelete = async () => {
    await deleteCredential(credential.id);
    toast({
        title: "Credential Deleted",
        description: `The entry for "${credential.name}" has been deleted.`,
        variant: 'destructive'
    })
  };

  const actions = (
    <TooltipProvider>
      <div className="flex items-center justify-end gap-1 sm:gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={handleCopy} disabled={!credential.password}>
              {copied ? (
                <ClipboardCheck className="h-4 w-4 text-green-500" />
              ) : (
                <ClipboardCopy className="h-4 w-4" />
              )}
              <span className="sr-only">Copy Password</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Copy Password</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" onClick={() => setIsEditing(true)}>
              <FilePenLine className="h-4 w-4" />
              <span className="sr-only">Edit</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Edit Credential</TooltipContent>
        </Tooltip>

        <AlertDialog>
          <Tooltip>
            <TooltipTrigger asChild>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                  <span className="sr-only">Delete</span>
                </Button>
              </AlertDialogTrigger>
            </TooltipTrigger>
            <TooltipContent>Delete Credential</TooltipContent>
          </Tooltip>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the
                credential for "{credential.name}".
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </TooltipProvider>
  );

  const editForm = isEditing && (
    <CredentialForm
      isOpen={isEditing}
      onClose={() => setIsEditing(false)}
      credential={credential}
    />
  );

  if (variant === "card") {
    return (
      <>
        <div className="group flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-card/60 p-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{credential.name}</p>
            <p className="truncate font-code text-sm text-muted-foreground">
              {credential.username}
            </p>
          </div>
          {actions}
        </div>
        {editForm}
      </>
    );
  }

  return (
    <>
      <TableRow className="group">
        <TableCell className="font-medium">{credential.name}</TableCell>
        <TableCell className="font-code text-sm text-muted-foreground">
          {credential.username}
        </TableCell>
        <TableCell className="text-right">{actions}</TableCell>
      </TableRow>
      {editForm}
    </>
  );
}
