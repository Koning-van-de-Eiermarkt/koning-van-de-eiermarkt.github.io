-- Koning van de Eiermarkt: databank voor accounts, scores en klassementen.
-- Plak dit volledig in Supabase > SQL Editor > New query en druk op Run.

-- Seizoenen: semester 1 = september t.e.m. januari, semester 2 = februari t.e.m. augustus.
create or replace function public.season_of(ts timestamptz)
returns text language sql stable set search_path = '' as $$
  select case
    when extract(month from ts at time zone 'Europe/Brussels') >= 9
      then extract(year from ts at time zone 'Europe/Brussels')::int || '-S1'
    when extract(month from ts at time zone 'Europe/Brussels') = 1
      then (extract(year from ts at time zone 'Europe/Brussels')::int - 1) || '-S1'
    else (extract(year from ts at time zone 'Europe/Brussels')::int - 1) || '-S2'
  end
$$;

create or replace function public.season_start(ts timestamptz)
returns timestamptz language sql stable set search_path = '' as $$
  select (case
    when extract(month from ts at time zone 'Europe/Brussels') >= 9
      then make_date(extract(year from ts at time zone 'Europe/Brussels')::int, 9, 1)
    when extract(month from ts at time zone 'Europe/Brussels') = 1
      then make_date(extract(year from ts at time zone 'Europe/Brussels')::int - 1, 9, 1)
    else make_date(extract(year from ts at time zone 'Europe/Brussels')::int, 2, 1)
  end)::timestamp at time zone 'Europe/Brussels'
$$;

-- Spelersprofielen: alleen spelersnaam en club zijn zichtbaar, nooit het e-mailadres.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique
    check (char_length(username) between 3 and 20 and username ~ '^[A-Za-z0-9_ .-]+$'),
  club text not null
    check (club in ('KringBrugge','De Zwoane','Brihos','Aethyra','Ad Omnes','SDA','MELK')),
  last_club_change timestamptz,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "iedereen ziet profielen" on public.profiles
  for select using (true);
create policy "eigen profiel maken" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "eigen profiel aanpassen" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Van club wisselen kan maar een keer per seizoen.
create or replace function public.profiles_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.last_club_change := null;
    return new;
  end if;
  new.id := old.id;
  new.created_at := old.created_at;
  if new.club is distinct from old.club then
    if old.last_club_change is not null
       and public.season_of(old.last_club_change) = public.season_of(now()) then
      raise exception 'Je kan maar een keer per seizoen van club wisselen';
    end if;
    new.last_club_change := now();
  else
    new.last_club_change := old.last_club_change;
  end if;
  return new;
end
$$;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.profiles_guard();

-- Grenzen per nacht: hogere scores of snellere spelletjes worden geweigerd.
-- Deze waarden zijn voorlopig en worden aangepast zodra de nachten gebouwd zijn.
create table public.night_limits (
  night int primary key,
  max_score int not null,
  min_seconds int not null
);
alter table public.night_limits enable row level security;
create policy "iedereen ziet grenzen" on public.night_limits for select using (true);
insert into public.night_limits (night, max_score, min_seconds) values
  (1, 100000, 15), (2, 100000, 60), (3, 100000, 60), (4, 100000, 60),
  (5, 100000, 60), (6, 100000, 60), (7, 100000, 30);

-- Scores: iedereen kan ze lezen, maar alleen submit_score kan ze toevoegen.
create table public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  club text not null,
  night int not null references public.night_limits(night),
  score int not null check (score >= 0),
  seconds int not null,
  daily_date date,
  created_at timestamptz not null default now()
);
create index scores_created_at_idx on public.scores (created_at);
create index scores_user_idx on public.scores (user_id);
create index scores_daily_idx on public.scores (daily_date);
alter table public.scores enable row level security;
create policy "iedereen ziet scores" on public.scores for select using (true);

create or replace function public.submit_score(p_night int, p_score int, p_seconds int, p_daily boolean default false)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_club text;
  v_lim public.night_limits;
  v_last timestamptz;
  v_id bigint;
begin
  if v_uid is null then raise exception 'Niet aangemeld'; end if;
  select club into v_club from public.profiles where id = v_uid;
  if v_club is null then raise exception 'Maak eerst een profiel aan'; end if;
  select * into v_lim from public.night_limits where night = p_night;
  if not found then raise exception 'Onbekende nacht'; end if;
  if p_score < 0 or p_score > v_lim.max_score then raise exception 'Deze score is niet mogelijk'; end if;
  if p_seconds < v_lim.min_seconds then raise exception 'Te snel gespeeld'; end if;
  select max(created_at) into v_last from public.scores where user_id = v_uid;
  if v_last is not null and v_last > now() - make_interval(secs => v_lim.min_seconds) then
    raise exception 'Te snel na je vorige score';
  end if;
  insert into public.scores (user_id, club, night, score, seconds, daily_date)
  values (v_uid, v_club, p_night, p_score, p_seconds,
          case when p_daily then (now() at time zone 'Europe/Brussels')::date end)
  returning id into v_id;
  return v_id;
end
$$;

-- Klassement: 'dag', 'week' of 'seizoen'. Week en seizoen tellen je beste score per nacht op.
create or replace function public.leaderboard(p_period text, p_limit int default 100)
returns table (rank bigint, user_id uuid, username text, club text, total bigint)
language sql stable security definer set search_path = '' as $$
  with bounds as (
    select case p_period
      when 'week' then date_trunc('week', now() at time zone 'Europe/Brussels') at time zone 'Europe/Brussels'
      else public.season_start(now())
    end as start_at
  ),
  best_per_night as (
    select s.user_id, s.night, max(s.score) as best
    from public.scores s, bounds b
    where (p_period = 'dag' and s.daily_date = (now() at time zone 'Europe/Brussels')::date)
       or (p_period in ('week', 'seizoen') and s.daily_date is null and s.created_at >= b.start_at)
    group by s.user_id, s.night
  ),
  totals as (
    select bpn.user_id, sum(bpn.best)::bigint as total from best_per_night bpn group by bpn.user_id
  )
  select rank() over (order by t.total desc), t.user_id, p.username, p.club, t.total
  from totals t join public.profiles p on p.id = t.user_id
  order by t.total desc
  limit least(greatest(p_limit, 1), 10000)
$$;

-- Clubklassement: som van de tien beste spelers per club dit seizoen.
create or replace function public.club_leaderboard()
returns table (rank bigint, club text, total bigint, players bigint)
language sql stable security definer set search_path = '' as $$
  with ranked as (
    select l.club, l.total, row_number() over (partition by l.club order by l.total desc) as rn
    from public.leaderboard('seizoen', 10000) l
  ),
  sums as (
    select r.club, sum(r.total)::bigint as total, count(*) as players
    from ranked r where r.rn <= 10 group by r.club
  )
  select rank() over (order by s.total desc), s.club, s.total, s.players
  from sums s order by s.total desc
$$;

-- Beheerders: niemand kan deze tabel via de website lezen, dus niemand ziet wie beheerder is.
create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admins enable row level security;

-- Zegt alleen aan de aangemelde speler zelf of hij beheerder is.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

create or replace function public.admin_delete_score(p_score_id bigint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Geen toegang'; end if;
  delete from public.scores where id = p_score_id;
end
$$;

create or replace function public.admin_delete_player(p_user_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Geen toegang'; end if;
  delete from auth.users where id = p_user_id;
end
$$;

-- Een speler kan altijd zijn eigen account en alle scores verwijderen.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet aangemeld'; end if;
  delete from auth.users where id = auth.uid();
end
$$;

-- Wie mag welke functie gebruiken.
revoke execute on function public.submit_score(int, int, int, boolean) from public, anon;
revoke execute on function public.admin_delete_score(bigint) from public, anon;
revoke execute on function public.admin_delete_player(uuid) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.submit_score(int, int, int, boolean) to authenticated;
grant execute on function public.admin_delete_score(bigint) to authenticated;
grant execute on function public.admin_delete_player(uuid) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.leaderboard(text, int) to anon, authenticated;
grant execute on function public.club_leaderboard() to anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant insert, update (username, club) on public.profiles to authenticated;
grant select on public.scores to anon, authenticated;
grant select on public.night_limits to anon, authenticated;
