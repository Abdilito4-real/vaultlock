# VaultLock

A zero-knowledge, end-to-end encrypted password manager: a Next.js PWA
with a red-and-black "terminal" aesthetic, optional cross-device sync,
biometric unlock, push notifications, and a security activity log.

Your master password never leaves your device and is never sent
anywhere — everything that touches the network (Supabase, push) only
ever sees already-encrypted ciphertext or non-secret metadata.

---

## Contents

- [Feature overview](#feature-overview)
- [Security model](#security-model)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Project structure](#project-structure)
- [Key flows](#key-flows)
- [Scripts](#scripts)
- [Known gaps / things to know](#known-gaps--things-to-know)

---

## Feature overview

- **Local encrypted vault** — credentials are encrypted with AES-256-GCM
  using a key derived from your master password (PBKDF2). The vault is
  stored as ciphertext in `localStorage`; nothing decrypted ever touches
  disk.
- **Cross-device sync (optional)** — sign in with email/password or
  Google (via Supabase Auth) and the *encrypted* vault blob follows you
  to another device. Supabase never sees your master password or
  plaintext data.
- **Biometric unlock** — Face ID / Touch ID / Windows Hello via
  WebAuthn, with a PRF-backed hardware-derived key when the platform
  authenticator supports it, and an honest fallback ("gate mode") when
  it doesn't (common on some Windows Hello configurations).
- **PWA** — installable (manifest + service worker), works offline for
  the app shell, has a floating "Install app" button with per-platform
  instructions where the native install prompt isn't available.
- **Push notifications** — Web Push (VAPID) alerts across your signed-in
  devices, e.g. "new sign-in detected" when your vault is pulled onto an
  unfamiliar device for the first time.
- **Security activity log** — a non-secret audit trail (unlocks, failed
  unlocks, credential changes, sign-ins, sync events) kept locally and
  optionally mirrored to your account so it covers every device.
- **Password generator, CSV export (PIN-gated), auto-lock on
  inactivity, clipboard auto-clear** — the baseline password-manager
  functionality this was originally built around.

## Security model

| Data | Where it lives | Who can see it |
|---|---|---|
| Master password | Never stored. Held in memory only while unlocking. | You, only |
| Derived vault key | Held in memory only while unlocked (`CryptoKey`, non-extractable use) | This browser tab, only |
| Encrypted vault (salt/iv/ciphertext) | `localStorage`, optionally Supabase `vaults` table | Anyone with device/DB access sees only ciphertext |
| Account password (Supabase Auth) | Supabase, hashed | Supabase — this is a *different* password from your master password, used only to prove which encrypted blob is yours |
| Biometric-wrapped password | `localStorage`, wrapped with a WebAuthn PRF secret (or a local "gate" key as fallback — see [webauthn.ts](src/app/(lib)/webauthn.ts)) | This device's platform authenticator, only (PRF mode); local storage access (gate mode — a deliberate, documented trade-off) |
| Activity log entries | `localStorage`, optionally Supabase `audit_log` table | Event type + non-secret label (credential name, email) + device + timestamp — never a password |

## Getting started

```bash
npm install
cp .env.local.example .env.local   # fill in Supabase + VAPID keys, see below
npm run dev                        # http://localhost:9002
```

The app works with **zero configuration** in local-only mode — sync,
biometrics-across-devices notices, and push simply stay hidden/disabled
until you add the env vars below. To turn on cross-device sync and push
notifications, follow **[docs/supabase-setup.md](docs/supabase-setup.md)**
(project + table + RLS policy setup, Google OAuth wiring) and generate a
VAPID key pair with `npx web-push generate-vapid-keys`.

## Environment variables

All in `.env.local` (gitignored; see `.env.local.example` for the
template):

| Variable | Required for | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Account sync, push subscriptions, audit log sync | From your Supabase project's API settings |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same | Safe to expose to the browser — RLS policies are what actually restrict access |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Push notifications (client) | `npx web-push generate-vapid-keys` |
| `VAPID_PRIVATE_KEY` | Push notifications (server) | Server-only secret, used in `src/app/api/notify/route.ts` |
| `VAPID_SUBJECT` | Push notifications | `mailto:` address required by the Web Push protocol |

## Project structure

```
src/
├── app/
│   ├── layout.tsx            Root layout. PWA manifest link + Apple web-app
│   │                         meta tags are hand-authored directly in <head>
│   │                         here rather than via Next's `metadata` export —
│   │                         see the comment in the file for why (a Next 15
│   │                         streaming-metadata gap that silently breaks PWA
│   │                         installability otherwise).
│   ├── page.tsx               Entry point. Wires <AuthProvider> + <VaultProvider>,
│   │                         chooses AuthScreen / LockScreen / MainView, mounts
│   │                         the install button and the dialog-freeze safety net.
│   ├── globals.css            Tailwind base + the red/black theme (CSS vars for
│   │                         light & dark), terminal grid background, the
│   │                         `.text-glow` / `.ring-glow` / `.caret-blink` utilities.
│   ├── icon.svg, apple-icon.png   Favicon / iOS home-screen icon (Next.js file
│   │                         convention) — rasterized from Main-Logo.svg by
│   │                         scripts/generate-icons.mjs.
│   │
│   ├── api/notify/route.ts    POST endpoint that sends a Web Push notification
│   │                         to every device on the *caller's own* account
│   │                         (session-scoped — can't target anyone else).
│   │
│   ├── (context)/
│   │   ├── vault-provider.tsx   The vault state machine: local encrypted
│   │   │                     storage, unlock/lock, credential CRUD, cloud
│   │   │                     sync orchestration, biometric enable/disable/
│   │   │                     unlock, and the audit-log hookup for all of it.
│   │   └── auth-provider.tsx    Supabase auth session state (email/password +
│   │                         Google). Exposes showAuthScreen/dismiss/request
│   │                         so a "Sign in" button elsewhere in the app can
│   │                         re-open the auth screen without losing vault
│   │                         state. Logs sign-in/out via Supabase's own event
│   │                         discriminator (not manual session diffing).
│   │
│   ├── (components)/
│   │   ├── lock-screen.tsx        Master password unlock/create UI +
│   │   │                       biometric quick-unlock button + enrollment.
│   │   ├── auth-screen.tsx        Account sign-in/sign-up (email/password +
│   │   │                       Google), explicit about account password vs.
│   │   │                       master password being different things.
│   │   ├── header.tsx             Main toolbar: add/export credential,
│   │   │                       profile popover (name, account & sync status,
│   │   │                       biometric toggle, push toggle + test button,
│   │   │                       activity log entry point, clipboard-clear
│   │   │                       timeout), lock button. Responsive: collapses
│   │   │                       to icon-only buttons on narrow screens.
│   │   ├── main-view.tsx          Post-unlock shell: header + search + list.
│   │   ├── credential-list.tsx    Responsive credential list — a table on
│   │   │                       `sm:` and up, stacked cards below it.
│   │   ├── credential-item.tsx    One credential's row/card + copy/edit/
│   │   │                       delete actions (shared between both variants).
│   │   ├── credential-form.tsx    Add/edit credential dialog.
│   │   ├── password-generator.tsx Configurable secure password generator.
│   │   ├── pin-dialog.tsx         Export PIN gate (separate from the master
│   │   │                       password — a local UX safeguard on export).
│   │   ├── import-dialog.tsx      CSV import: pick a file, preview parsed
│   │   │                       rows, optionally skip name+username
│   │   │                       duplicates, one batched write to the vault.
│   │   ├── biometric-enroll-dialog.tsx  Password-confirmation dialog used to
│   │   │                       turn on biometrics from Settings, where the
│   │   │                       password isn't already in hand.
│   │   ├── audit-log-panel.tsx    Activity log viewer.
│   │   ├── brand.tsx              LogoMark / Wordmark — thin wrappers around
│   │   │                       the SVG brand assets in /public.
│   │   ├── install-app-button.tsx Floating "Install app" pill; native prompt
│   │   │                       where available, per-platform instructions
│   │   │                       (iOS/Android/desktop) otherwise.
│   │   ├── sw-register.tsx        Registers public/sw.js.
│   │   └── dialog-body-fix.tsx    Safety net for a Radix Dialog/AlertDialog
│   │                           chaining bug that could leave the whole app
│   │                           unclickable (see comment in the file).
│   │
│   ├── (lib)/
│   │   ├── crypto.ts          Web Crypto helpers: PBKDF2 key derivation,
│   │   │                    AES-256-GCM encrypt/decrypt, secure password
│   │   │                    generation, base64 <-> buffer helpers.
│   │   ├── types.ts            `Credential` / `EncryptedVault` types.
│   │   ├── vault-sync.ts       Push/pull the encrypted vault blob to/from
│   │   │                    Supabase's `vaults` table.
│   │   ├── webauthn.ts         Biometric unlock: WebAuthn credential
│   │   │                    registration/assertion, PRF-based key wrapping
│   │   │                    with the "gate mode" fallback.
│   │   ├── push.ts             Web Push subscribe/unsubscribe + "send to my
│   │   │                    devices" (calls the API route with the user's
│   │   │                    own access token).
│   │   ├── audit.ts            Activity log: local read/write + best-effort
│   │   │                    Supabase mirror + pull/clear.
│   │   ├── no-autofill.ts      Shared props (`data-lpignore`, `data-1p-ignore`,
│   │   │                    etc.) that tell browser/extension password
│   │   │                    managers to leave VaultLock's own sensitive
│   │   │                    fields alone.
│   │   ├── profile.ts          Local display-name metadata — explicitly
│   │   │                    *not* part of the encrypted vault.
│   │   ├── pin.ts              Export PIN hashing/verification.
│   │   ├── export.ts           CSV export of decrypted credentials.
│   │   └── import.ts           CSV import: a small RFC4180-ish parser +
│   │                        header-alias mapping (accepts VaultLock's own
│   │                        export plus Chrome/Bitwarden/LastPass-style
│   │                        column names). Parsing happens entirely
│   │                        client-side — the file never leaves the browser.
│   │
│   └── (hooks)/use-inactivity-timer.ts   Auto-lock after N minutes idle.
│
├── lib/
│   ├── supabase/client.ts     Lazy Supabase browser client — importing it
│   │                        never throws even with no env vars set;
│   │                        `isSupabaseConfigured` lets callers degrade
│   │                        gracefully to local-only behavior.
│   ├── placeholder-images.(ts|json)   Unused shadcn scaffold leftovers.
│   └── utils.ts               `cn()` class-merging helper (shadcn convention).
│
├── hooks/
│   ├── use-toast.ts           shadcn toast state machine.
│   └── use-mobile.tsx         Mobile-breakpoint media query hook.
│
├── components/ui/             shadcn/ui primitives (Radix-based): button,
│                             input, dialog, alert-dialog, card, popover,
│                             switch, slider, table, scroll-area, toast, etc.
│                             Standard, mostly unmodified except `dialog.tsx`
│                             / `alert-dialog.tsx`, which got a mobile-width
│                             fix (`calc(100vw-2rem)` instead of edge-to-edge).
│
└── ai/                        Unused Genkit/Google AI scaffold left over from
                              the original Firebase Studio template — never
                              wired into the app. Safe to delete along with
                              the `genkit`/`@genkit-ai/*`/`firebase` deps in
                              package.json if you want to trim the install.

public/
├── manifest.webmanifest       PWA manifest (name, icons, standalone display).
├── sw.js                      Service worker: app-shell caching (network-first)
│                             + push event handling. Deliberately never caches
│                             /api/* or any vault data.
├── icons/                     Rasterized PWA icons (192/512/maskable-512).
├── logo.svg, wordmark.svg     Brand assets (source: root Main-Logo.svg /
│                             header.svg), served statically for the header/
│                             lock screen/auth screen brand marks.

scripts/
└── generate-icons.mjs         Rasterizes Main-Logo.svg into every PNG size
                              the app needs (favicon, apple-touch-icon,
                              manifest icons) via `sharp`. Re-run it whenever
                              Main-Logo.svg changes.

docs/
├── supabase-setup.md          Step-by-step: create a Supabase project, the
│                             `vaults` / `push_subscriptions` / `audit_log`
│                             tables + RLS policies, Google OAuth wiring.
└── blueprint.md               The original Firebase Studio scaffold's
                              blueprint (brass/gold theme, local-only,
                              PBKDF2). Superseded by this README and
                              globals.css — kept for history, not current.
```

## Key flows

**Unlocking the vault** (`vault-provider.tsx`): `unlockVault(password)` /
`unlockWithBiometric()` both funnel through a shared, unlogged
`attemptUnlock` core so a biometric unlock doesn't also record a
duplicate "password unlocked" audit entry — each public function logs
its own distinct event type around that shared core.

**Cross-device sign-in** (`vault-provider.tsx`'s sync effect): when a
Supabase session appears, the app checks whether *this device* already
had a local vault before pulling. If the remote vault is new to this
device, that's treated as a "new device" signal — it triggers both an
audit log entry and a push notification to your other devices.

**Biometric enrollment** has two entry points that share one code path
(`enableBiometric` in `vault-provider.tsx`): the checkbox offered right
after unlocking with your password (password already in hand), and the
Settings toggle via `biometric-enroll-dialog.tsx` (password not in hand,
so it asks). Either way, the password is verified against the vault
*before* being wrapped, so a typo can't silently brick biometric unlock
later.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 9002 (Turbopack) |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `next lint` |
| `node scripts/generate-icons.mjs` | Regenerate PWA/app icon PNGs from `Main-Logo.svg` |

## Known gaps / things to know

- **Biometric "gate mode"**: when a platform authenticator doesn't
  support the WebAuthn PRF extension (some Windows Hello setups), the
  app falls back to requiring a successful biometric check before
  attempting to unwrap a locally-stored key — weaker than the PRF path,
  since the wrapping key itself has to live in `localStorage`. This is
  disclosed to the user in-app when it happens, not silent.
- **No failed-unlock lockout**: the activity log records failed unlock
  attempts, but nothing currently rate-limits or locks out repeated
  attempts. Would need to live in `vault-provider.tsx`'s `unlockVault`.
- **Unused deps**: `firebase`, `genkit`, `@genkit-ai/*`, and `src/ai/`
  are leftovers from the original scaffold — not imported anywhere in
  the app. `apphosting.yaml` (Firebase App Hosting config) is likewise
  present but unused now that sync runs on Supabase.
- **Chrome's own "save password?" prompt** can't be fully suppressed
  from the page side (`no-autofill.ts` reliably stops third-party
  password-manager extensions, but browsers' native prompts are a
  separate, less controllable thing).
