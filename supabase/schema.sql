-- GLOOZY early access — run once in Supabase SQL editor.
-- Pass number = id (serial). 1 X account = 1 pass, 1 wallet = 1 pass.
create table if not exists public.gloozy_early_access (
  id bigint generated always as identity primary key,
  x_id text not null unique,
  x_handle text not null,
  wallet text not null unique check (wallet ~ '^0x[0-9a-f]{40}$'),
  created_at timestamptz not null default now()
);

-- Lock the table down: only the server (service-role key) may read/write.
-- No anon/authenticated policies are created, so public keys get nothing.
alter table public.gloozy_early_access enable row level security;
revoke all on public.gloozy_early_access from anon, authenticated;
