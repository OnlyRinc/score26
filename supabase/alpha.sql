-- Score26 Alpha: Feedback und Nutzungsstatistik. Im Supabase SQL-Editor ausführen.
-- Vorher in der letzten Zeile DEINE E-MAIL eintragen (die, mit der du dich in Score26 anmeldest).
--
-- Was gespeichert wird:
--   app_events: welche Bereiche genutzt werden (z. B. "Training gestartet"), mit einer zufälligen
--               Geräte-Nummer und, wenn angemeldet, der Konto-ID. Keine Würfe, keine Namen, keine Orte.
--   feedback:   was Tester über den Feedback-Knopf schicken.
-- Jeder darf nur hineinschreiben. Lesen darf nur, wer in "alpha_admins" steht (du).

create table if not exists public.app_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  device_id text not null check (length(device_id) between 8 and 64),
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (length(name) <= 40),
  props jsonb not null default '{}'::jsonb check (length(props::text) <= 2000),
  platform text check (length(platform) <= 20),
  standalone boolean,
  app_version text check (length(app_version) <= 20)
);
create index if not exists app_events_created on public.app_events (created_at desc);
create index if not exists app_events_device on public.app_events (device_id);

create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  device_id text not null check (length(device_id) between 8 and 64),
  user_id uuid references auth.users (id) on delete set null,
  mood smallint check (mood between 1 and 4),
  kind text check (kind in ('idee', 'fehler', 'lob', 'sonstiges')),
  message text not null check (length(message) between 1 and 4000),
  contact text check (length(contact) <= 200),
  page text check (length(page) <= 200),
  platform text check (length(platform) <= 20),
  standalone boolean,
  app_version text check (length(app_version) <= 20)
);

create table if not exists public.alpha_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.app_events enable row level security;
alter table public.feedback enable row level security;
alter table public.alpha_admins enable row level security;

grant insert on public.app_events, public.feedback to anon, authenticated;
revoke select, update, delete on public.app_events, public.feedback from anon, authenticated;
revoke all on public.alpha_admins from anon, authenticated;

drop policy if exists "Ereignis senden" on public.app_events;
create policy "Ereignis senden" on public.app_events for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));
drop policy if exists "Feedback senden" on public.feedback;
create policy "Feedback senden" on public.feedback for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));

-- Übersicht für die Seite /alpha/ in der App. Liefert nur Daten, wenn du angemeldet bist und Admin bist.
create or replace function public.alpha_overview(days int default 30)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  since timestamptz := now() - make_interval(days => greatest(1, least(days, 365)));
  result jsonb;
begin
  if not exists (select 1 from alpha_admins where user_id = auth.uid()) then
    raise exception 'not allowed';
  end if;

  select jsonb_build_object(
    'testers', coalesce((
      select jsonb_agg(t order by t.last_seen desc) from (
        select
          coalesce(e.user_id::text, e.device_id) as id,
          max(nullif(p.display_name, '')) as name,
          min(e.created_at) as first_seen,
          max(e.created_at) as last_seen,
          count(distinct date_trunc('day', e.created_at at time zone 'Europe/Berlin')) as active_days,
          count(*) filter (where e.name = 'match_start') as matches,
          count(*) filter (where e.name = 'training_start') as trainings,
          count(*) filter (where e.name = 'training_finish') as trainings_done,
          count(*) filter (where e.name = 'tournament_create') as tournaments,
          bool_or(e.standalone) as installed,
          max(e.platform) as platform
        from app_events e
        left join profiles p on p.id = e.user_id
        where e.created_at >= since
        group by coalesce(e.user_id::text, e.device_id)
      ) t
    ), '[]'::jsonb),
    'daily', coalesce((
      select jsonb_agg(d order by d.day) from (
        select (e.created_at at time zone 'Europe/Berlin')::date as day,
               count(distinct coalesce(e.user_id::text, e.device_id)) as people,
               count(*) filter (where e.name = 'match_start') as matches,
               count(*) filter (where e.name = 'training_start') as trainings
        from app_events e where e.created_at >= since group by 1
      ) d
    ), '[]'::jsonb),
    'trainings', coalesce((
      select jsonb_agg(x order by x.n desc) from (
        select e.props->>'mode' as mode, count(*) as n
        from app_events e where e.created_at >= since and e.name = 'training_start' group by 1
      ) x
    ), '[]'::jsonb),
    'feedback', coalesce((
      select jsonb_agg(f order by f.created_at desc) from (
        select fb.id, fb.created_at, fb.mood, fb.kind, fb.message, fb.contact, fb.page, fb.platform,
               nullif(p.display_name, '') as name
        from feedback fb left join profiles p on p.id = fb.user_id
        where fb.created_at >= since
        order by fb.created_at desc limit 200
      ) f
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

revoke all on function public.alpha_overview(int) from public, anon;
grant execute on function public.alpha_overview(int) to authenticated;

-- Darf ich die Übersicht sehen? (zeigt den Knopf im Konto nur dir)
create or replace function public.is_alpha_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$ select exists (select 1 from alpha_admins where user_id = auth.uid()) $$;
revoke all on function public.is_alpha_admin() from public, anon;
grant execute on function public.is_alpha_admin() to authenticated;

-- Dich selbst als Admin eintragen: DEINE E-MAIL zwischen die Anführungszeichen schreiben.
insert into public.alpha_admins (user_id)
select id from auth.users where lower(email) = lower('DEINE-EMAIL@example.com')
on conflict do nothing;
