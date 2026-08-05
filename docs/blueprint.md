# **App Name**: VaultLock

> **Historical document.** This is the original Firebase Studio scaffold
> blueprint — kept for history, not current. The style guidelines below
> (dark blue/teal, brass accents) were superseded by the red-and-black
> theme in `src/app/globals.css`, and "local-only" no longer describes
> the app (see the root [README.md](../README.md) for cross-device sync,
> biometric unlock, PWA/push, and the activity log). The KDF is PBKDF2,
> not Argon2id — that line was aspirational even in the original scaffold
> and never matched `src/app/(lib)/crypto.ts`.

## Core Features:

- Vault Unlock: Unlock the vault using a master password. The password is never stored, and a secure KDF (Argon2id) is used to derive an encryption key. Salt + KDF parameters are stored.
- Encrypted Storage: Store credentials as an encrypted JSON file, encrypted using AES-256-GCM or XChaCha20-Poly1305. Decrypted secrets are never written to disk.
- Credential Management (CRUD): Enable creating, reading (after vault unlock), updating, and deleting credential entries within the vault.
- Auto-Lock: Automatically lock the vault on app restart and after a period of inactivity (e.g., 5 minutes).
- Clipboard Handling: Allow copying passwords to the clipboard with an auto-clear function after a configurable timeout period. Make sure the clipboard clear timer is adjustable as a user tool.
- Password Generation: Generate strong, random passwords based on configurable length and character set options (uppercase, lowercase, numbers, symbols) using a cryptographically secure method.

## Style Guidelines:

- Primary color: Dark blue (#30475E), providing a sense of security and trust.
- Background color: Very dark gray (#1A1A1A), creating a secure and private feel with a dark theme.
- Accent color: Teal (#3A98B9) to provide a touch of modern style and highlight interactive elements.
- Font pairing: 'Inter' (sans-serif) for both headlines and body text, to ensure legibility and a modern user experience. Note: currently only Google Fonts are supported.
- Use simple and clear icons from a minimalist set (e.g., Phosphor Icons) for intuitive navigation.
- Maintain a clean and straightforward layout to focus on essential functionalities without clutter.
- Incorporate subtle transitions and feedback animations for user actions (e.g., vault unlock, password copy) to improve perceived responsiveness.