"use client";

import { useState, useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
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
import { Textarea } from "@/components/ui/textarea";
import { useVault } from "../(context)/vault-provider";
import { Credential } from "../(lib)/types";
import { Eye, EyeOff, Loader2, Save, Sparkles, Tag, User, Link as LinkIcon } from "lucide-react";
import { noAutofillProps } from "../(lib)/no-autofill";
import PasswordGenerator from "./password-generator";
import { useToast } from "@/hooks/use-toast";

interface CredentialFormProps {
  isOpen: boolean;
  onClose: () => void;
  credential?: Credential;
}

type FormData = {
  name: string;
  username: string;
  password?: string;
  url?: string;
  notes?: string;
};

export default function CredentialForm({
  isOpen,
  onClose,
  credential,
}: CredentialFormProps) {
  const { addCredential, updateCredential } = useVault();
  const { register, handleSubmit, reset, setValue, control } = useForm<FormData>();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (credential) {
      reset(credential);
    } else {
      reset({
        name: "",
        username: "",
        password: "",
        url: "",
        notes: "",
      });
    }
  }, [credential, reset, isOpen]);

  const onSubmit = async (data: FormData) => {
    setIsLoading(true);
    try {
      if (credential) {
        await updateCredential({ ...credential, ...data });
        toast({
          title: "Credential Updated",
          description: "Your changes have been saved.",
        });
      } else {
        await addCredential(data);
        toast({
          title: "Credential Added",
          description: "The new credential has been added to your vault.",
        });
      }
      onClose();
    } catch (error) {
      console.error(error);
      toast({
        title: "Error",
        description: "Failed to save the credential.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              {credential ? "Edit Credential" : "Add New Credential"}
            </DialogTitle>
            <DialogDescription>
              {credential
                ? "Update the details for this entry."
                : "Fill in the details for the new entry."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-4" autoComplete="off">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <div className="relative">
                <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="name"
                  className="pl-9"
                  {...register("name", { required: true })}
                  {...noAutofillProps}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="username">Username/Email</Label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="username"
                  className="pl-9"
                  {...register("username", { required: true })}
                  {...noAutofillProps}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Controller
                  name="password"
                  control={control}
                  render={({ field }) => (
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    className="pr-10 font-code"
                    {...field}
                    {...noAutofillProps}
                  />
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-1"
                onClick={() => setIsGeneratorOpen(true)}
              >
                <Sparkles className="mr-2 h-4 w-4" />
                Generate Password
              </Button>
            </div>
            <div className="space-y-2">
              <Label htmlFor="url">URL</Label>
              <div className="relative">
                <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="url"
                  className="pl-9"
                  {...register("url")}
                  placeholder="https://example.com"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" {...register("notes")} />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <Save className="mr-2 h-4 w-4" />
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <PasswordGenerator
        isOpen={isGeneratorOpen}
        onClose={() => setIsGeneratorOpen(false)}
        onPasswordGenerated={(p) => {
            setValue("password", p);
            setIsGeneratorOpen(false);
        }}
      />
    </>
  );
}
