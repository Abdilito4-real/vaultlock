"use client";

import { useState } from "react";
import AppHeader from "./header";
import CredentialList from "./credential-list";
import { useVault } from "../(context)/vault-provider";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

export default function MainView() {
  const { credentials } = useVault();
  const [searchTerm, setSearchTerm] = useState("");

  const filteredCredentials = credentials.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.username.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-[85vh] w-full max-w-4xl flex-col gap-3 sm:h-[80vh] sm:gap-4">
      <AppHeader />
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Search by name or username..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-9"
        />
      </div>
      <CredentialList credentials={filteredCredentials} />
    </div>
  );
}
