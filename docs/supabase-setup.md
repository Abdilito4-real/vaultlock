# Setting up Supabase for cross-device sync

VaultLock stays zero-knowledge: your master password never leaves your
device, and only an already-encrypted vault blob (ciphertext, not
credentials) is ever stored in Supabase. Supabase is used for two things:

1. **Account sign-in** (email/password and Google) so the app knows which
   encrypted blob is yours.
2. **Storing that encrypted blob** in a `vaults` table, one row per user,
   protected by row-level security so only you can read or write your row.

## 1. Create a project

1. Go to [supabase.com](https://supabase.com) → **New project**.
2. Once it's provisioned, open **Project Settings → API**.
3. Copy the **Project URL** and the **anon / public key**.
4. In this repo, copy `.env.local.example` to `.env.local` and paste them in:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   ```

5. Restart `npm run dev` after adding the file (Next.js only reads env
   files at startup).

## 2. Create the `vaults` table

Open **SQL Editor** in the Supabase dashboard and run:

```sql
create table if not exists public.vaults (
  user_id uuid primary key references auth.users (id) on delete cascade,
  salt text not null,
  iv text not null,
  ciphertext text not null,
  updated_at timestamptz not null default now()
);

alter table public.vaults enable row level security;

create policy "Users can read their own vault"
  on public.vaults for select
  using (auth.uid() = user_id);

create policy "Users can insert their own vault"
  on public.vaults for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own vault"
  on public.vaults for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```

That's it — no service-role key, no server code. The anon key combined
with these policies means a signed-in user can only ever touch the row
that matches their own `auth.uid()`.

## 3. Enable email/password sign-in

Email/password is on by default under **Authentication → Providers →
Email**. Turn off "Confirm email" if you want sign-up to work
immediately without a verification email (optional, dev convenience).

## 4. Enable Google sign-in

1. **Authentication → Providers → Google** → toggle it on.
2. Create an OAuth client in the
   [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
   (type: Web application).
3. Add this as an **Authorized redirect URI** (Supabase shows the exact
   value on the same Providers page — it looks like
   `https://your-project-ref.supabase.co/auth/v1/callback`).
4. Paste the Google **Client ID** and **Client Secret** into the Supabase
   Google provider settings and save.
5. In **Authentication → URL Configuration**, add your app's URL (e.g.
   `http://localhost:9002` for local dev, plus your production URL) to
   **Redirect URLs**.

Once both are configured, the app's sign-in screen will offer "Continue
with Google" alongside email/password automatically.

## 5. Push notifications table

Push subscriptions (one row per browser/device that's opted in) live in
their own table, also RLS-protected:

```sql
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

create policy "Users can read their own push subscriptions"
  on public.push_subscriptions for select
  using (auth.uid() = user_id);

create policy "Users can insert their own push subscriptions"
  on public.push_subscriptions for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own push subscriptions"
  on public.push_subscriptions for delete
  using (auth.uid() = user_id);
```

The actual sending (`web-push` + your VAPID keys) happens server-side in
`src/app/api/notify/route.ts`, using the signed-in user's own session —
so a signed-in device can only ever push to its own account's other
devices, the same way vault sync is scoped.

## 6. Activity log table

The activity log (Settings → Activity log) is non-secret by design —
event type, an optional label like a credential's name or an email,
a device description, and a timestamp. Never a password.

```sql
create table if not exists public.audit_log (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  event_type text not null,
  detail text,
  device text not null,
  created_at timestamptz not null default now()
);

alter table public.audit_log enable row level security;

create policy "Users can read their own audit log"
  on public.audit_log for select
  using (auth.uid() = user_id);

create policy "Users can insert their own audit log entries"
  on public.audit_log for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own audit log"
  on public.audit_log for delete
  using (auth.uid() = user_id);

create index if not exists audit_log_user_id_created_at_idx
  on public.audit_log (user_id, created_at desc);
```

Note `id` has no default: the app generates the UUID client-side (so the
same event can be logged locally and mirrored to Supabase under an
identical id) and always supplies it on insert.
