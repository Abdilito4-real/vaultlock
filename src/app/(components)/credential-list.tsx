"use client";

import { Credential } from "../(lib)/types";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import CredentialItem from "./credential-item";
import { ScrollArea } from "@/components/ui/scroll-area";

interface CredentialListProps {
  credentials: Credential[];
}

export default function CredentialList({ credentials }: CredentialListProps) {
  if (credentials.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/80 bg-card/40">
        <div className="flex flex-col items-center gap-1.5 px-6 text-center">
          <h3 className="font-headline text-xl font-semibold tracking-tight">
            No credentials yet
          </h3>
          <p className="text-sm text-muted-foreground">
            Add your first credential to start filling your vault.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Table on wider screens — columns have room to breathe. */}
      <ScrollArea className="hidden flex-1 rounded-xl border border-border/70 bg-card/40 sm:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Name</TableHead>
              <TableHead>Username</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {credentials.map((cred) => (
              <CredentialItem key={cred.id} credential={cred} variant="row" />
            ))}
          </TableBody>
        </Table>
      </ScrollArea>

      {/* Stacked cards on small screens — a table's columns don't fit. */}
      <ScrollArea className="flex-1 sm:hidden">
        <div className="space-y-2 pr-1">
          {credentials.map((cred) => (
            <CredentialItem key={cred.id} credential={cred} variant="card" />
          ))}
        </div>
      </ScrollArea>
    </>
  );
}
