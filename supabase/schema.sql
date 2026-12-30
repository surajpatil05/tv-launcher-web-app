-- Run once in the Supabase SQL editor.
create table if not exists public.launcher_library (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.launcher_library enable row level security;

create policy "own row only" on public.launcher_library
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
