-- SavorDeck Supabase Schema (Paste into Supabase SQL Editor & Click Run)
-- Strict Row-Level Security (RLS): each user can only access their own recipes & profile.

create table if not exists public.savordeck_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  is_pro boolean not null default false,
  palette text not null default 'blue',
  updated_at timestamptz not null default now()
);

create table if not exists public.savordeck_vaults (
  user_id uuid primary key references auth.users(id) on delete cascade,
  books jsonb not null default '[]'::jsonb,
  recipes jsonb not null default '[]'::jsonb,
  groceries jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.savordeck_profiles enable row level security;
alter table public.savordeck_vaults enable row level security;

create policy "Users manage own SavorDeck profile"
  on public.savordeck_profiles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own SavorDeck vault"
  on public.savordeck_vaults
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Apple Guideline 5.1.1(v) Account/Data Deletion Helper
create or replace function public.delete_my_savordeck_data()
returns void
language plpgsql
security definer
as $$
begin
  delete from public.savordeck_vaults where user_id = auth.uid();
  delete from public.savordeck_profiles where user_id = auth.uid();
end;
$$;
