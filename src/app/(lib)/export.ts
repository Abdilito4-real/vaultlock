"use client";

import { Credential } from "./types";

function escapeCsvField(field: string | undefined): string {
  if (field === undefined || field === null) return "";
  const stringField = String(field);
  if (/[",\n]/.test(stringField)) {
    return `"${stringField.replace(/"/g, '""')}"`;
  }
  return stringField;
}

export function credentialsToCSV(credentials: Credential[]): string {
  // name,url,username,password,notes is the common format most
  // password managers (Chrome, Bitwarden, etc.) accept for import.
  const headers = ["name", "url", "username", "password", "notes"];
  const rows = credentials.map((c) =>
    [c.name, c.url, c.username, c.password, c.notes]
      .map(escapeCsvField)
      .join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportCredentialsAsCSV(credentials: Credential[]) {
  const csv = credentialsToCSV(credentials);
  const timestamp = new Date().toISOString().split("T")[0];
  downloadFile(csv, `vaultlock-export-${timestamp}.csv`, "text/csv;charset=utf-8;");
}
