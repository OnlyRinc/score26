-- Score26 Konten (Login Schritt 1): im Supabase SQL-Editor ausführen.
-- Legt pro angemeldeter Person ein Profil an. Jeder sieht und ändert nur sein eigenes Profil.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  -- Welcher Spieler auf dem Gerät bin ich? (lokale Spieler-ID, wird in Schritt 2 abgeglichen)
  player_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
grant select, insert, update on public.profiles to authenticated;
revoke all on public.profiles from anon;

drop policy if exists "Eigenes Profil lesen" on public.profiles;
create policy "Eigenes Profil lesen" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Eigenes Profil anlegen" on public.profiles;
create policy "Eigenes Profil anlegen" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "Eigenes Profil aendern" on public.profiles;
create policy "Eigenes Profil aendern" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Profil automatisch anlegen, sobald sich jemand zum ersten Mal anmeldet
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profil erweitert: Profilbild und eigene Darts
alter table public.profiles add column if not exists avatar text;          -- kleines Bild (256×256, als Daten-Text)
alter table public.profiles add column if not exists darts_model text;     -- Marke und Modell
alter table public.profiles add column if not exists darts_weight numeric; -- Gewicht in Gramm
alter table public.profiles drop constraint if exists avatar_size;
alter table public.profiles add constraint avatar_size check (avatar is null or length(avatar) < 200000);
