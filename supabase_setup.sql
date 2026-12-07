-- ============================================================================
-- Nirn Adventurer's Folio — Passwordless Supabase Setup (Name-only + DM)
-- Paste this into your Supabase SQL Editor and click "Run".
-- ============================================================================

-- Reset old auth-linked tables cleanly if they exist
drop table if exists public.dm_notes cascade;
drop table if exists public.dm_custom_equipment cascade;
drop table if exists public.characters cascade;
drop table if exists public.profiles cascade;

-- 1. Player & DM accounts (no email or password required)
create table public.profiles (
  id text primary key,
  name text not null,
  role text not null default 'player' check (role in ('player', 'dm')),
  created_at timestamptz not null default now()
);

-- 2. Characters table (live-synced across all phones)
create table public.characters (
  id text primary key,
  owner_id text references public.profiles(id) on delete set null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index characters_owner_idx on public.characters(owner_id);

-- 3. DM-Only Secret Notes (shown only in the DM Sanctum)
create table public.dm_notes (
  character_id text primary key references public.characters(id) on delete cascade,
  note text not null default '',
  updated_at timestamptz not null default now()
);

-- 4. DM-Only Custom Equipment Forge
create table public.dm_custom_equipment (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Open RLS Policies (no email/password login required)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.characters enable row level security;
alter table public.dm_notes enable row level security;
alter table public.dm_custom_equipment enable row level security;

create policy "allow_all_profiles" on public.profiles for all using (true) with check (true);
create policy "allow_all_characters" on public.characters for all using (true) with check (true);
create policy "allow_all_dm_notes" on public.dm_notes for all using (true) with check (true);
create policy "allow_all_dm_equipment" on public.dm_custom_equipment for all using (true) with check (true);

-- ============================================================================
-- Enable Realtime Sync across all phones
-- ============================================================================
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'characters') then
    alter publication supabase_realtime add table public.characters;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dm_notes') then
    alter publication supabase_realtime add table public.dm_notes;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dm_custom_equipment') then
    alter publication supabase_realtime add table public.dm_custom_equipment;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles') then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;
