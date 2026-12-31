-- Run once in the Supabase SQL editor. Safe to run again.
create table if not exists public.launcher_library (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.launcher_library enable row level security;

-- New Supabase projects do not expose tables to the API without an explicit grant.
revoke all on public.launcher_library from anon;
grant select, insert, update, delete on public.launcher_library to authenticated;

drop policy if exists "own row only" on public.launcher_library;
create policy "own row only" on public.launcher_library
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
