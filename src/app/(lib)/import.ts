"use client";

// CSV import — the counterpart to export.ts. Parses entirely client-side
// (the raw file never leaves the browser, let alone the device); only
// the resulting credential objects ever get encrypted into the vault.
// Accepts VaultLock's own export format plus the common column names
// used by Chrome, Bitwarden, LastPass, and similar CSV exports.

import { Credential } from "./types";

type CredentialField = "name" | "url" | "username" | "password" | "notes";

const HEADER_ALIASES: Record<string, CredentialField> = {
  name: "name",
  title: "name",
  "account name": "name",
  "item name": "name",
  url: "url",
  uri: "url",
  website: "url",
  "web site": "url",
  login_uri: "url",
  username: "username",
  user: "username",
  login: "username",
  email: "username",
  login_username: "username",
  password: "password",
  pass: "password",
  login_password: "password",
  notes: "notes",
  note: "notes",
  extra: "notes",
  comments: "notes",
};

// A small RFC4180-ish CSV parser — handles quoted fields, embedded
// commas/newlines, and doubled-quote escaping (""), which a naive
// split(",")/split("\n") can't (and our own export.ts relies on quoting
// exactly this way for fields containing commas or newlines).
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };

  let i = 0;
  const len = text.length;
  while (i < len) {
    const char = text[i];
    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += char;
      i++;
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      i++;
      continue;
    }
    if (char === ",") {
      pushField();
      i++;
      continue;
    }
    if (char === "\r") {
      i++;
      continue;
    }
    if (char === "\n") {
      pushRow();
      i++;
      continue;
    }
    field += char;
    i++;
  }
  if (field.length > 0 || row.length > 0) pushRow();

  // Drop fully-blank trailing/stray lines.
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ""));
}

export type ImportCredential = Omit<Credential, "id" | "createdAt" | "updatedAt">;

export interface ImportResult {
  credentials: ImportCredential[];
  skippedRows: number;
}

export function csvToCredentials(text: string): ImportResult {
  const rows = parseCSV(text.replace(/^\uFEFF/, "")); // strip a UTF-8 BOM if present
  if (rows.length === 0) return { credentials: [], skippedRows: 0 };

  const headerRow = rows[0].map((h) => h.trim().toLowerCase());
  const colIndex: Partial<Record<CredentialField, number>> = {};
  headerRow.forEach((h, idx) => {
    const field = HEADER_ALIASES[h];
    if (field && colIndex[field] === undefined) colIndex[field] = idx;
  });

  const hasRecognizedHeader = Object.keys(colIndex).length > 0;
  let dataRows = rows;
  if (hasRecognizedHeader) {
    dataRows = rows.slice(1);
  } else {
    // No header we recognize — assume VaultLock's own column order
    // (name,url,username,password,notes) rather than giving up.
    colIndex.name = 0;
    colIndex.url = 1;
    colIndex.username = 2;
    colIndex.password = 3;
    colIndex.notes = 4;
  }

  const get = (row: string[], field: CredentialField): string => {
    const idx = colIndex[field];
    return idx !== undefined ? (row[idx] ?? "").trim() : "";
  };

  const credentials: ImportCredential[] = [];
  let skippedRows = 0;

  for (const row of dataRows) {
    const name = get(row, "name");
    const username = get(row, "username");
    const password = get(row, "password");
    const url = get(row, "url");
    const notes = get(row, "notes");

    if (!name && !username && !password && !url) {
      skippedRows++;
      continue;
    }

    credentials.push({
      name: name || username || url || "Imported credential",
      username,
      password: password || undefined,
      url: url || undefined,
      notes: notes || undefined,
    });
  }

  return { credentials, skippedRows };
}
