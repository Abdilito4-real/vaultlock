// Props to spread onto sensitive <Input>s (master password, account
// password, vault entry fields, PINs) so the browser's own password
// manager — and any third-party password-manager extension the user has
// installed — leaves them alone. Without this, it's common for a rival
// extension to "helpfully" inject its own autofill/generate-password
// overlay onto our master-password field, which is actively confusing
// (and undesirable: your master password is deliberately something we
// never want stored anywhere else). Each data-* attribute below is the
// documented opt-out convention for a specific manager; autoComplete
// covers the browser's own built-in one.
export const noAutofillProps = {
  autoComplete: "off",
  "data-lpignore": "true", // LastPass
  "data-1p-ignore": "", // 1Password
  "data-bwignore": "true", // Bitwarden
  "data-dashlane-ignore": "true", // Dashlane
  "data-form-type": "other", // generic heuristic hint
} as const;
