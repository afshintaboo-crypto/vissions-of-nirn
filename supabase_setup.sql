-- ============================================================================
-- Nirn Adventurer's Folio — Supabase Database, Auth Roles, RLS & Realtime Setup
-- Paste this entire file into your Supabase SQL Editor and click "Run".
-- ============================================================================

-- 1. Profiles table (stores each user's role: 'player' or 'dm')
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text default '',
  role text not null default 'player' check (role in ('player', 'dm')),
  created_at timestamptz not null default now()
);

-- Automatically create a 'player' profile whenever a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'display_name', split_part(coalesce(new.email, ''), '@', 1)),
    'player'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Helper function: returns true only if the logged-in user has role = 'dm'
create or replace function public.is_dm()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'dm'
  );
$$;

-- 2. Characters table (synced in real time; owned by a player or unassigned)
create table if not exists public.characters (
  id text primary key,
  owner_id uuid references auth.users(id) on delete set null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists characters_owner_idx on public.characters(owner_id);

-- 3. DM-Only Secret Notes (completely invisible to players)
create table if not exists public.dm_notes (
  character_id text primary key references public.characters(id) on delete cascade,
  note text not null default '',
  updated_at timestamptz not null default now()
);

-- 4. DM-Only Custom Equipment (items Afshin creates in the DM Forge tab)
create table if not exists public.dm_custom_equipment (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Row-Level Security (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.characters enable row level security;
alter table public.dm_notes enable row level security;
alter table public.dm_custom_equipment enable row level security;

-- Profiles: users can read/update their own name; DM can read all profiles (to assign characters)
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select using (id = auth.uid() or public.is_dm());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

-- Characters: players only see & edit their own sheet; DM sees & edits all sheets
drop policy if exists "characters_select" on public.characters;
create policy "characters_select" on public.characters
  for select using (owner_id = auth.uid() or public.is_dm());

drop policy if exists "characters_insert" on public.characters;
create policy "characters_insert" on public.characters
  for insert with check (owner_id = auth.uid() or public.is_dm());

drop policy if exists "characters_update" on public.characters;
create policy "characters_update" on public.characters
  for update using (owner_id = auth.uid() or public.is_dm())
  with check (owner_id = auth.uid() or public.is_dm());

drop policy if exists "characters_delete" on public.characters;
create policy "characters_delete" on public.characters
  for delete using (owner_id = auth.uid() or public.is_dm());

-- DM Secret Notes: strictly DM-only
drop policy if exists "dm_notes_dm_only" on public.dm_notes;
create policy "dm_notes_dm_only" on public.dm_notes
  for all using (public.is_dm()) with check (public.is_dm());

-- DM Custom Equipment Forge: strictly DM-only
drop policy if exists "dm_equipment_dm_only" on public.dm_custom_equipment;
create policy "dm_equipment_dm_only" on public.dm_custom_equipment
  for all using (public.is_dm()) with check (public.is_dm());

-- ============================================================================
-- Realtime Publications (live sync across phones)
-- ============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'characters'
  ) then
    alter publication supabase_realtime add table public.characters;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dm_notes'
  ) then
    alter publication supabase_realtime add table public.dm_notes;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dm_custom_equipment'
  ) then
    alter publication supabase_realtime add table public.dm_custom_equipment;
  end if;
end $$;

-- ============================================================================
-- AFTER YOU SIGN UP IN THE APP AS AFSHIN (DM):
-- Run this one line (replace with your actual DM email) to promote your account:
--
--   update public.profiles set role = 'dm' where email = 'YOUR_DM_EMAIL@example.com';
--
-- ============================================================================
