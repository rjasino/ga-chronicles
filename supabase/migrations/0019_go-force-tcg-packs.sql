-- Go Force v2 TCG Pack Selection: schema, RLS privacy, and access helpers.

-- ---------------------------------------------------------------------------
-- 1. Alter existing settings, sessions, and rounds tables
-- ---------------------------------------------------------------------------

alter table public.go_force_page_settings
  add column if not exists round_1_pack_size integer not null default 10
    constraint go_force_page_settings_r1_pack_size_range check (round_1_pack_size between 1 and 100),
  add column if not exists round_2_pack_size integer not null default 5
    constraint go_force_page_settings_r2_pack_size_range check (round_2_pack_size between 1 and 100),
  add column if not exists round_3_pack_size integer not null default 2
    constraint go_force_page_settings_r3_pack_size_range check (round_3_pack_size between 1 and 100),
  add column if not exists round_1_go_limit integer not null default 3
    constraint go_force_page_settings_r1_go_limit_range check (round_1_go_limit between 1 and 20),
  add column if not exists round_2_go_limit integer not null default 2
    constraint go_force_page_settings_r2_go_limit_range check (round_2_go_limit between 1 and 20),
  add column if not exists round_3_go_limit integer not null default 1
    constraint go_force_page_settings_r3_go_limit_range check (round_3_go_limit between 1 and 20),
  add column if not exists default_self_join_enabled boolean not null default true;

alter table public.go_force_page_settings
  alter column round_voting_timed set default false,
  alter column round_voting_seconds set default 60,
  alter column final_ballot_timed set default false,
  alter column final_ballot_seconds set default 60,
  alter column minimum_round_three_go_voters set default 1;

update public.go_force_page_settings
set round_voting_timed = false,
    round_voting_seconds = 60,
    final_ballot_timed = false,
    final_ballot_seconds = 60,
    minimum_round_three_go_voters = 1
where id = true;

alter table public.go_force_page_settings
  drop column if exists wheel_fallback_enabled;

alter table public.go_force_sessions
  add column if not exists session_mode text not null default 'selections'
    constraint go_force_sessions_mode_valid check (session_mode in ('selections', 'packs')),
  add column if not exists self_join_enabled boolean not null default true;

alter table public.go_force_sessions
  alter column session_mode set default 'packs';

alter table public.go_force_sessions
  drop column if exists wheel_fallback_enabled;

drop function if exists public.go_force_set_wheel_fallback(uuid, boolean);
drop function if exists public.go_force_draw_fallback_selection(uuid);
drop table if exists public.go_force_round_fallback_queues;

alter table public.go_force_rounds
  drop constraint if exists go_force_rounds_go_limit_matches_number,
  drop constraint if exists go_force_rounds_go_limit_check;

alter table public.go_force_rounds
  add column if not exists pack_size integer not null default 10
    constraint go_force_rounds_pack_size_range check (pack_size between 1 and 100);

alter table public.go_force_rounds
  drop constraint if exists go_force_rounds_go_limit_range;

alter table public.go_force_rounds
  add constraint go_force_rounds_go_limit_range check (go_limit between 1 and 20);

-- ---------------------------------------------------------------------------
-- 2. New TCG pack, card, vote, and lock-in tables
-- ---------------------------------------------------------------------------

create table public.go_force_packs (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.go_force_rounds(id) on delete cascade,
  pack_number integer not null check (pack_number > 0),
  opened_at timestamptz not null default now(),
  voting_deadline_at timestamptz null,
  closed_at timestamptz null,
  created_at timestamptz not null default now(),
  unique (round_id, pack_number)
);

create table public.go_force_pack_cards (
  id uuid primary key default gen_random_uuid(),
  pack_id uuid not null references public.go_force_packs(id) on delete cascade,
  round_id uuid not null references public.go_force_rounds(id) on delete cascade,
  session_game_id uuid not null references public.go_force_session_games(id) on delete cascade,
  card_order integer not null check (card_order > 0),
  advancement_outcome text not null default 'pending'
    check (advancement_outcome in ('pending', 'advanced', 'eliminated')),
  unique (round_id, session_game_id),
  unique (pack_id, card_order)
);

create table public.go_force_pack_votes (
  id uuid primary key default gen_random_uuid(),
  pack_card_id uuid not null references public.go_force_pack_cards(id) on delete cascade,
  pack_id uuid not null references public.go_force_packs(id) on delete cascade,
  participant_account_id uuid not null references public.accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (pack_card_id, participant_account_id)
);

create table public.go_force_pack_lock_ins (
  pack_id uuid not null references public.go_force_packs(id) on delete cascade,
  participant_account_id uuid not null references public.accounts(id) on delete cascade,
  locked_at timestamptz not null default now(),
  primary key (pack_id, participant_account_id)
);

create index idx_go_force_packs_round_id on public.go_force_packs (round_id);
create index idx_go_force_pack_cards_pack_id on public.go_force_pack_cards (pack_id);
create index idx_go_force_pack_votes_pack_id on public.go_force_pack_votes (pack_id);
create index idx_go_force_pack_lock_ins_pack_id on public.go_force_pack_lock_ins (pack_id);

-- ---------------------------------------------------------------------------
-- 3. Access helpers & safe aggregate projections
-- ---------------------------------------------------------------------------

create or replace function public.go_force_session_for_pack(target_pack uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select r.session_id
  from public.go_force_packs p
  join public.go_force_rounds r on r.id = p.round_id
  where p.id = target_pack;
$$;
revoke all on function public.go_force_session_for_pack(uuid) from public;
grant execute on function public.go_force_session_for_pack(uuid) to anon, authenticated;

create or replace function public.go_force_session_for_round(target_round uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select r.session_id
  from public.go_force_rounds r
  where r.id = target_round;
$$;
revoke all on function public.go_force_session_for_round(uuid) from public;
grant execute on function public.go_force_session_for_round(uuid) to anon, authenticated;

create or replace function public.go_force_pack_is_closed(target_pack uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.go_force_packs p
    where p.id = target_pack
      and p.closed_at is not null
  );
$$;
revoke all on function public.go_force_pack_is_closed(uuid) from public;
grant execute on function public.go_force_pack_is_closed(uuid) to anon, authenticated;

create or replace function public.go_force_can_view_live_session(target_session uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null
    and (
      public.go_force_can_access_session(target_session)
      or exists (
        select 1
        from public.go_force_sessions s
        where s.id = target_session
          and s.status in (
            'ready',
            'live',
            'final_ballot',
            'complete',
            'stopped_no_finalists',
            'incomplete_vote_threshold'
          )
      )
    );
$$;
revoke all on function public.go_force_can_view_live_session(uuid) from public;
grant execute on function public.go_force_can_view_live_session(uuid) to authenticated;

create or replace function public.go_force_pack_lock_in_counts(target_pack uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with target_session as (
    select public.go_force_session_for_pack(target_pack) as session_id
  )
  select case
    when (select session_id from target_session) is null then
      jsonb_build_object('lockedActiveCount', 0, 'activeParticipantCount', 0)
    when not (
      public.go_force_can_view_live_session((select session_id from target_session))
      or public.go_force_public_results_ready((select session_id from target_session))
    ) then
      jsonb_build_object('lockedActiveCount', 0, 'activeParticipantCount', 0)
    else
      jsonb_build_object(
        'lockedActiveCount', (
          select count(*)::integer
          from public.go_force_pack_lock_ins l
          join public.go_force_session_participants p
            on p.session_id = (select session_id from target_session)
           and p.account_id = l.participant_account_id
          where l.pack_id = target_pack
            and p.active = true
        ),
        'activeParticipantCount', (
          select count(*)::integer
          from public.go_force_session_participants p
          where p.session_id = (select session_id from target_session)
            and p.active = true
        )
      )
  end;
$$;
revoke all on function public.go_force_pack_lock_in_counts(uuid) from public;
grant execute on function public.go_force_pack_lock_in_counts(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Row level security (spectator live viewing + strict open-pack privacy)
-- ---------------------------------------------------------------------------

alter table public.go_force_packs enable row level security;
alter table public.go_force_pack_cards enable row level security;
alter table public.go_force_pack_votes enable row level security;
alter table public.go_force_pack_lock_ins enable row level security;

-- Broaden authenticated live-session viewing to signed-in spectators
drop policy if exists "session members read sessions" on public.go_force_sessions;
create policy "authenticated users read live or completed sessions"
on public.go_force_sessions for select to authenticated
using (public.go_force_can_view_live_session(id));

drop policy if exists "session members read roster" on public.go_force_session_participants;
create policy "authenticated users read live or completed roster"
on public.go_force_session_participants for select to authenticated
using (public.go_force_can_view_live_session(session_id));

drop policy if exists "session members read game snapshots" on public.go_force_session_games;
create policy "authenticated users read live or completed game snapshots"
on public.go_force_session_games for select to authenticated
using (public.go_force_can_view_live_session(session_id));

drop policy if exists "session members read rounds" on public.go_force_rounds;
create policy "authenticated users read live or completed rounds"
on public.go_force_rounds for select to authenticated
using (public.go_force_can_view_live_session(session_id));

drop policy if exists "go force session members join private channel" on realtime.messages;
create policy "authenticated users join go force session channel"
on realtime.messages for select to authenticated
using (
  (select realtime.topic()) ~ '^go-force:session:[0-9a-f-]{36}$'
  and public.go_force_can_view_live_session(split_part((select realtime.topic()), ':', 3)::uuid)
);

-- Packs and pack cards: readable by authenticated live viewers and published public results
create policy "authenticated users read packs"
on public.go_force_packs for select to authenticated
using (public.go_force_can_view_live_session(public.go_force_session_for_round(round_id)));

create policy "public reads published packs"
on public.go_force_packs for select to anon
using (public.go_force_public_results_ready(public.go_force_session_for_round(round_id)));

create policy "authenticated users read pack cards"
on public.go_force_pack_cards for select to authenticated
using (public.go_force_can_view_live_session(public.go_force_session_for_round(round_id)));

create policy "public reads published pack cards"
on public.go_force_pack_cards for select to anon
using (public.go_force_public_results_ready(public.go_force_session_for_round(round_id)));

-- Open-pack vote privacy: only the caller's own votes are readable until closed_at is set
create policy "participants read own open pack votes or closed pack votes"
on public.go_force_pack_votes for select to anon, authenticated
using (
  participant_account_id = auth.uid()
  or (
    public.go_force_pack_is_closed(pack_id)
    and (
      public.go_force_can_view_live_session(public.go_force_session_for_pack(pack_id))
      or public.go_force_public_results_ready(public.go_force_session_for_pack(pack_id))
    )
  )
);

-- Lock-ins: caller sees own lock-in while open; closed packs expose lock-in rows
create policy "participants read own or closed pack lock ins"
on public.go_force_pack_lock_ins for select to authenticated
using (
  participant_account_id = auth.uid()
  or public.go_force_pack_is_closed(pack_id)
);

grant select on public.go_force_packs to anon, authenticated;
grant select on public.go_force_pack_cards to anon, authenticated;
grant select on public.go_force_pack_votes to anon, authenticated;
grant select on public.go_force_pack_lock_ins to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Session creation, open self-join, and Active/Away roster RPCs
-- ---------------------------------------------------------------------------

drop function if exists public.go_force_create_session(integer, uuid[]);

create or replace function public.go_force_create_session(
  target_goty_year integer,
  target_participant_ids uuid[] default '{}'::uuid[],
  pack_sizes integer[] default null,
  go_limits integer[] default null,
  self_join_enabled boolean default null
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  created_session uuid;
  participant_ids uuid[];
  active_account_count integer;
  inserted_participant_count integer;
  settings_row public.go_force_page_settings%rowtype;
  effective_self_join boolean;
  r1_pack integer;
  r2_pack integer;
  r3_pack integer;
  r1_go integer;
  r2_go integer;
  r3_go integer;
begin
  if auth.uid() is null or not public.has_role('admin') then
    raise exception 'NOT_AUTHORIZED';
  end if;
  if target_goty_year is null or target_goty_year not between 2000 and 2100 then
    raise exception 'INVALID_GOTY_YEAR';
  end if;

  participant_ids := coalesce(target_participant_ids, '{}'::uuid[]);
  if cardinality(participant_ids) > 64 then
    raise exception 'INVALID_ROSTER';
  end if;

  if cardinality(participant_ids) > 0 then
    select count(*) into active_account_count
    from public.accounts
    where id = any(participant_ids) and status = 'active';
    if active_account_count <> cardinality(participant_ids) then
      raise exception 'ACTIVE_ACCOUNT_REQUIRED';
    end if;
  end if;

  select * into settings_row
  from public.go_force_page_settings
  where id = true;

  effective_self_join := coalesce(self_join_enabled, settings_row.default_self_join_enabled, true);

  if pack_sizes is not null then
    if cardinality(pack_sizes) <> 3
       or pack_sizes[1] not between 1 and 100
       or pack_sizes[2] not between 1 and 100
       or pack_sizes[3] not between 1 and 100 then
      raise exception 'INVALID_PACK_SIZES';
    end if;
    r1_pack := pack_sizes[1];
    r2_pack := pack_sizes[2];
    r3_pack := pack_sizes[3];
  else
    r1_pack := coalesce(settings_row.round_1_pack_size, 10);
    r2_pack := coalesce(settings_row.round_2_pack_size, 5);
    r3_pack := coalesce(settings_row.round_3_pack_size, 2);
  end if;

  if go_limits is not null then
    if cardinality(go_limits) <> 3
       or go_limits[1] not between 1 and 20
       or go_limits[2] not between 1 and 20
       or go_limits[3] not between 1 and 20 then
      raise exception 'INVALID_GO_LIMITS';
    end if;
    r1_go := go_limits[1];
    r2_go := go_limits[2];
    r3_go := go_limits[3];
  else
    r1_go := coalesce(settings_row.round_1_go_limit, 3);
    r2_go := coalesce(settings_row.round_2_go_limit, 2);
    r3_go := coalesce(settings_row.round_3_go_limit, 1);
  end if;

  insert into public.go_force_sessions (
    goty_year, game_master_id, status, session_mode, self_join_enabled
  )
  values (
    target_goty_year, auth.uid(), 'ready', 'packs', effective_self_join
  )
  returning id into created_session;

  if cardinality(participant_ids) > 0 then
    insert into public.go_force_session_participants (
      session_id, account_id, display_name_snapshot, roster_order, active
    )
    select created_session,
           account.id,
           coalesce(nullif(trim(account.display_name), ''), account.username, 'Player'),
           requested.roster_order::integer,
           true
    from unnest(participant_ids) with ordinality as requested(account_id, roster_order)
    join public.accounts account on account.id = requested.account_id
    where account.status = 'active';

    get diagnostics inserted_participant_count = row_count;
    if inserted_participant_count <> cardinality(participant_ids) then
      raise exception 'ACTIVE_ACCOUNT_REQUIRED';
    end if;
  end if;

  insert into public.go_force_rounds (session_id, round_number, status, pack_size, go_limit)
  values
    (created_session, 1, 'pending', r1_pack, r1_go),
    (created_session, 2, 'pending', r2_pack, r2_go),
    (created_session, 3, 'pending', r3_pack, r3_go);

  return created_session;
end;
$$;
revoke all on function public.go_force_create_session(integer, uuid[], integer[], integer[], boolean) from public;
grant execute on function public.go_force_create_session(integer, uuid[], integer[], integer[], boolean) to authenticated;

create or replace function public.go_force_start_session(target_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  target public.go_force_sessions%rowtype;
  roster_count integer;
  game_count integer;
begin
  if auth.uid() is null or not public.go_force_is_facilitator(target_session) then
    raise exception 'NOT_AUTHORIZED';
  end if;
  select * into target from public.go_force_sessions where id = target_session for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if target.status <> 'ready' then raise exception 'SESSION_NOT_READY'; end if;

  select count(*) into roster_count
  from public.go_force_session_participants
  where session_id = target_session and active;
  if roster_count = 0 and not target.self_join_enabled then
    raise exception 'EMPTY_ROSTER';
  end if;

  select count(*) into game_count
  from public.go_force_annual_games
  where goty_year = target.goty_year and eligibility_state = 'eligible';
  if game_count = 0 then raise exception 'NO_ELIGIBLE_GAMES'; end if;

  insert into public.go_force_session_games (session_id, annual_game_id, title_snapshot, source_year, display_order)
  select target_session, ag.id, ag.title, ag.goty_year,
         row_number() over (order by ag.display_order, lower(ag.title))::integer
  from public.go_force_annual_games ag
  where ag.goty_year = target.goty_year and ag.eligibility_state = 'eligible';

  update public.go_force_sessions
  set status = 'live', started_at = now(), updated_at = now()
  where id = target_session;

  update public.go_force_rounds
  set status = 'active', started_at = now()
  where session_id = target_session and round_number = 1;

  if not found then
    insert into public.go_force_rounds (session_id, round_number, status, pack_size, go_limit, started_at)
    values (target_session, 1, 'active', 10, 3, now());
  end if;

  return jsonb_build_object('status', 'live', 'round', 1, 'roster', roster_count, 'games', game_count);
end;
$$;
revoke all on function public.go_force_start_session(uuid) from public;
grant execute on function public.go_force_start_session(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Internal pack & final ballot closure helpers
-- ---------------------------------------------------------------------------

create or replace function public._go_force_close_pack_internal(target_pack uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pack_row public.go_force_packs%rowtype;
  round_row public.go_force_rounds%rowtype;
  session_row public.go_force_sessions%rowtype;
  session_id_value uuid;
  closed_at_value timestamptz;
  advanced_in_pack integer;
  total_advanced_in_round integer;
  pool_size integer;
  drawn_in_round integer;
  new_status text;
  next_round integer;
  active_count integer;
  round_three_go_voters integer;
  configured_min integer;
  effective_min integer;
begin
  select r.session_id into session_id_value
  from public.go_force_packs p
  join public.go_force_rounds r on r.id = p.round_id
  where p.id = target_pack;

  if session_id_value is null then raise exception 'PACK_NOT_FOUND'; end if;

  select * into session_row from public.go_force_sessions where id = session_id_value for update;
  select * into pack_row from public.go_force_packs where id = target_pack for update;
  select * into round_row from public.go_force_rounds where id = pack_row.round_id for update;

  if pack_row.closed_at is not null then
    select count(*)::integer into advanced_in_pack
    from public.go_force_pack_cards c
    where c.pack_id = target_pack and c.advancement_outcome = 'advanced';

    return jsonb_build_object(
      'packId', target_pack,
      'closed', true,
      'roundComplete', round_row.status = 'complete',
      'advancedCount', advanced_in_pack,
      'sessionStatus', session_row.status,
      'nextRound', null
    );
  end if;

  closed_at_value := clock_timestamp();

  update public.go_force_packs
  set closed_at = closed_at_value
  where id = target_pack;

  update public.go_force_pack_cards c
  set advancement_outcome = case
    when exists (
      select 1 from public.go_force_pack_votes v
      where v.pack_card_id = c.id
    ) then 'advanced'
    else 'eliminated'
  end
  where c.pack_id = target_pack;

  select count(*)::integer into advanced_in_pack
  from public.go_force_pack_cards c
  where c.pack_id = target_pack and c.advancement_outcome = 'advanced';

  if round_row.round_number = 1 then
    select count(*)::integer into pool_size
    from public.go_force_session_games sg
    where sg.session_id = session_row.id;
  else
    select count(*)::integer into pool_size
    from public.go_force_pack_cards pc
    join public.go_force_rounds pr on pr.id = pc.round_id
    where pr.session_id = session_row.id
      and pr.round_number = round_row.round_number - 1
      and pc.advancement_outcome = 'advanced';
  end if;

  select count(*)::integer into drawn_in_round
  from public.go_force_pack_cards pc
  where pc.round_id = round_row.id;

  if drawn_in_round < pool_size then
    return jsonb_build_object(
      'packId', target_pack,
      'closed', true,
      'roundComplete', false,
      'advancedCount', advanced_in_pack,
      'sessionStatus', session_row.status,
      'nextRound', null
    );
  end if;

  update public.go_force_rounds
  set status = 'complete', ended_at = closed_at_value
  where id = round_row.id;

  select count(*)::integer into total_advanced_in_round
  from public.go_force_pack_cards pc
  where pc.round_id = round_row.id and pc.advancement_outcome = 'advanced';

  new_status := session_row.status;
  next_round := null;

  if total_advanced_in_round = 0 then
    new_status := 'stopped_no_finalists';
    update public.go_force_sessions
    set status = new_status, completed_at = closed_at_value, updated_at = closed_at_value
    where id = session_row.id;
  elsif round_row.round_number < 3 then
    next_round := round_row.round_number + 1;
    update public.go_force_rounds
    set status = 'active', started_at = closed_at_value
    where session_id = session_row.id and round_number = next_round;

    if not found then
      insert into public.go_force_rounds (
        session_id, round_number, status, pack_size, go_limit, started_at
      )
      values (
        session_row.id,
        next_round,
        'active',
        case next_round when 2 then 5 else 2 end,
        case next_round when 2 then 2 else 1 end,
        closed_at_value
      );
    end if;
  else
    select count(*)::integer into active_count
    from public.go_force_session_participants p
    where p.session_id = session_row.id and p.active = true;

    select count(distinct v.participant_account_id)::integer into round_three_go_voters
    from public.go_force_pack_votes v
    join public.go_force_pack_cards pc on pc.id = v.pack_card_id
    where pc.round_id = round_row.id;

    select coalesce(minimum_round_three_go_voters, 1) into configured_min
    from public.go_force_page_settings
    where id = true;

    effective_min := least(coalesce(configured_min, 1), greatest(active_count, 0));

    if effective_min > 0 and round_three_go_voters < effective_min then
      new_status := 'incomplete_vote_threshold';
      update public.go_force_sessions
      set status = new_status, completed_at = closed_at_value, updated_at = closed_at_value
      where id = session_row.id;
    else
      new_status := 'final_ballot';
      update public.go_force_sessions
      set status = new_status, updated_at = closed_at_value
      where id = session_row.id;
    end if;
  end if;

  return jsonb_build_object(
    'packId', target_pack,
    'closed', true,
    'roundComplete', true,
    'advancedCount', advanced_in_pack,
    'totalAdvancedInRound', total_advanced_in_round,
    'sessionStatus', new_status,
    'nextRound', next_round
  );
end;
$$;
revoke all on function public._go_force_close_pack_internal(uuid) from public;

create or replace function public._go_force_close_final_ballot_internal(target_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.go_force_sessions%rowtype;
  ballot_closed_at timestamptz;
  submitted_votes_count integer;
  active_count integer;
  completion numeric(5, 2);
  winner_ids uuid[];
  tally jsonb;
begin
  select * into session_row
  from public.go_force_sessions
  where id = target_session
  for update;

  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if session_row.status <> 'final_ballot' then raise exception 'BALLOT_NOT_OPEN'; end if;

  select count(*)::integer into submitted_votes_count
  from public.go_force_final_ballot_votes v
  where v.session_id = target_session
    and v.submitted_at is not null
    and v.finalist_game_id is not null;

  if submitted_votes_count = 0 then
    raise exception 'NO_BALLOTS_SUBMITTED';
  end if;

  ballot_closed_at := clock_timestamp();

  update public.go_force_final_ballot_votes
  set closed_at = ballot_closed_at
  where session_id = target_session and closed_at is null;

  select count(*)::integer into active_count
  from public.go_force_session_participants p
  where p.session_id = target_session and p.active = true;

  completion := case when active_count <= 0 then 100
    else round(least(100, (submitted_votes_count::numeric * 100) / active_count), 2) end;

  select coalesce(jsonb_object_agg(finalist_game_id, total), '{}'::jsonb) into tally
  from (
    select finalist_game_id, count(*)::integer as total
    from public.go_force_final_ballot_votes
    where session_id = target_session
      and submitted_at is not null
      and finalist_game_id is not null
    group by finalist_game_id
  ) counts;

  select coalesce(array_agg(finalist_game_id), '{}'::uuid[]) into winner_ids
  from (
    select finalist_game_id, count(*) as total
    from public.go_force_final_ballot_votes
    where session_id = target_session
      and submitted_at is not null
      and finalist_game_id is not null
    group by finalist_game_id
    having count(*) = (
      select max(inner_counts.total)
      from (
        select count(*) as total
        from public.go_force_final_ballot_votes
        where session_id = target_session
          and submitted_at is not null
          and finalist_game_id is not null
        group by finalist_game_id
      ) inner_counts
    )
  ) winners;

  update public.go_force_sessions
  set status = 'complete',
      completed_at = ballot_closed_at,
      vote_completion_percentage = completion,
      updated_at = ballot_closed_at
  where id = target_session;

  insert into public.go_force_results (session_id, winner_game_ids, final_vote_totals)
  values (target_session, winner_ids, tally)
  on conflict (session_id) do update
  set winner_game_ids = excluded.winner_game_ids,
      final_vote_totals = excluded.final_vote_totals,
      updated_at = ballot_closed_at;

  return jsonb_build_object(
    'status', 'complete',
    'completion', completion,
    'submitted', submitted_votes_count,
    'winners', winner_ids,
    'tally', tally
  );
end;
$$;
revoke all on function public._go_force_close_final_ballot_internal(uuid) from public;

-- ---------------------------------------------------------------------------
-- 7. Pack gameplay RPCs (open, vote/lock-in, unlock, close, expire)
-- ---------------------------------------------------------------------------

create or replace function public.go_force_open_pack(
  target_session uuid,
  shuffled_card_game_ids uuid[]
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.go_force_sessions%rowtype;
  active_round public.go_force_rounds%rowtype;
  remaining_pool uuid[];
  expected_count integer;
  distinct_input_count integer;
  valid_input_count integer;
  next_pack_number integer;
  voting_timed boolean;
  voting_secs integer;
  deadline_value timestamptz;
  new_pack_id uuid;
  cards_json jsonb;
begin
  if auth.uid() is null or not public.go_force_is_facilitator(target_session) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into session_row
  from public.go_force_sessions
  where id = target_session
  for update;

  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if session_row.status <> 'live' then raise exception 'SESSION_NOT_LIVE'; end if;
  if session_row.session_mode <> 'packs' then raise exception 'INVALID_SESSION_MODE'; end if;

  select * into active_round
  from public.go_force_rounds
  where session_id = target_session and status = 'active'
  order by round_number desc
  limit 1
  for update;

  if not found then raise exception 'NO_ACTIVE_ROUND'; end if;

  if exists (
    select 1 from public.go_force_packs p
    where p.round_id = active_round.id and p.closed_at is null
  ) then
    raise exception 'PACK_ALREADY_OPEN';
  end if;

  select coalesce(array_agg(sg.id), '{}'::uuid[]) into remaining_pool
  from public.go_force_session_games sg
  where sg.session_id = target_session
    and (
      active_round.round_number = 1
      or exists (
        select 1
        from public.go_force_pack_cards prior_card
        join public.go_force_rounds prior_round on prior_round.id = prior_card.round_id
        where prior_round.session_id = target_session
          and prior_round.round_number = active_round.round_number - 1
          and prior_card.session_game_id = sg.id
          and prior_card.advancement_outcome = 'advanced'
      )
    )
    and not exists (
      select 1 from public.go_force_pack_cards existing_card
      where existing_card.round_id = active_round.id
        and existing_card.session_game_id = sg.id
    );

  if coalesce(cardinality(remaining_pool), 0) = 0 then
    raise exception 'ROUND_EXHAUSTED';
  end if;

  expected_count := least(active_round.pack_size, cardinality(remaining_pool));

  if shuffled_card_game_ids is null or cardinality(shuffled_card_game_ids) <> expected_count then
    raise exception 'INVALID_PACK_CARDS';
  end if;

  select count(distinct x)::integer into distinct_input_count
  from unnest(shuffled_card_game_ids) as x;
  if distinct_input_count <> expected_count then
    raise exception 'INVALID_PACK_CARDS';
  end if;

  select count(*)::integer into valid_input_count
  from unnest(shuffled_card_game_ids) as x
  where x = any(remaining_pool);
  if valid_input_count <> expected_count then
    raise exception 'INVALID_PACK_CARDS';
  end if;

  select coalesce(max(pack_number), 0) + 1 into next_pack_number
  from public.go_force_packs
  where round_id = active_round.id;

  select coalesce(round_voting_timed, false), coalesce(round_voting_seconds, 60)
  into voting_timed, voting_secs
  from public.go_force_page_settings
  where id = true;

  if coalesce(voting_timed, false) then
    deadline_value := clock_timestamp() + make_interval(secs => coalesce(voting_secs, 60));
  else
    deadline_value := null;
  end if;

  insert into public.go_force_packs (round_id, pack_number, opened_at, voting_deadline_at)
  values (active_round.id, next_pack_number, clock_timestamp(), deadline_value)
  returning id into new_pack_id;

  insert into public.go_force_pack_cards (pack_id, round_id, session_game_id, card_order)
  select new_pack_id, active_round.id, item.game_id, item.ord::integer
  from unnest(shuffled_card_game_ids) with ordinality as item(game_id, ord);

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', pc.id,
        'sessionGameId', pc.session_game_id,
        'cardOrder', pc.card_order
      )
      order by pc.card_order
    ),
    '[]'::jsonb
  ) into cards_json
  from public.go_force_pack_cards pc
  where pc.pack_id = new_pack_id;

  return jsonb_build_object(
    'packId', new_pack_id,
    'packNumber', next_pack_number,
    'round', active_round.round_number,
    'votingDeadlineAt', deadline_value,
    'cards', cards_json
  );
end;
$$;
revoke all on function public.go_force_open_pack(uuid, uuid[]) from public;
grant execute on function public.go_force_open_pack(uuid, uuid[]) to authenticated;

create or replace function public.go_force_submit_pack_selection(
  target_pack uuid,
  selected_game_ids uuid[] default '{}'::uuid[]
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pack_row public.go_force_packs%rowtype;
  round_row public.go_force_rounds%rowtype;
  session_row public.go_force_sessions%rowtype;
  clean_game_ids uuid[];
  valid_card_count integer;
  earlier_go_count integer;
  active_count integer;
  locked_active_count integer;
  auto_closed boolean := false;
  round_outcome jsonb := null;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHORIZED'; end if;

  select * into pack_row from public.go_force_packs where id = target_pack for update;
  if not found then raise exception 'PACK_NOT_FOUND'; end if;

  select * into round_row from public.go_force_rounds where id = pack_row.round_id for update;
  select * into session_row from public.go_force_sessions where id = round_row.session_id for update;

  if session_row.status <> 'live' or round_row.status <> 'active' then
    raise exception 'PACK_NOT_OPEN';
  end if;
  if pack_row.closed_at is not null then
    raise exception 'PACK_ALREADY_CLOSED';
  end if;
  if pack_row.voting_deadline_at is not null and clock_timestamp() >= pack_row.voting_deadline_at then
    raise exception 'PACK_TIMER_EXPIRED';
  end if;
  if not public.go_force_is_participant(session_row.id) then
    raise exception 'NOT_ACTIVE_PARTICIPANT';
  end if;

  select coalesce(array_agg(distinct x), '{}'::uuid[]) into clean_game_ids
  from unnest(coalesce(selected_game_ids, '{}'::uuid[])) as x;

  if cardinality(clean_game_ids) > 0 then
    select count(*)::integer into valid_card_count
    from public.go_force_pack_cards pc
    where pc.pack_id = target_pack
      and pc.session_game_id = any(clean_game_ids);

    if valid_card_count <> cardinality(clean_game_ids) then
      raise exception 'INVALID_PACK_SELECTION';
    end if;
  end if;

  select count(*)::integer into earlier_go_count
  from public.go_force_pack_votes v
  join public.go_force_pack_cards pc on pc.id = v.pack_card_id
  where pc.round_id = round_row.id
    and v.pack_id <> target_pack
    and v.participant_account_id = auth.uid();

  if earlier_go_count + cardinality(clean_game_ids) > round_row.go_limit then
    raise exception 'GO_LIMIT_EXCEEDED';
  end if;

  delete from public.go_force_pack_votes
  where pack_id = target_pack
    and participant_account_id = auth.uid();

  if cardinality(clean_game_ids) > 0 then
    insert into public.go_force_pack_votes (pack_card_id, pack_id, participant_account_id)
    select pc.id, target_pack, auth.uid()
    from public.go_force_pack_cards pc
    where pc.pack_id = target_pack
      and pc.session_game_id = any(clean_game_ids);
  end if;

  insert into public.go_force_pack_lock_ins (pack_id, participant_account_id, locked_at)
  values (target_pack, auth.uid(), clock_timestamp())
  on conflict (pack_id, participant_account_id) do update
  set locked_at = excluded.locked_at;

  select count(*)::integer into active_count
  from public.go_force_session_participants p
  where p.session_id = session_row.id and p.active = true;

  select count(*)::integer into locked_active_count
  from public.go_force_pack_lock_ins l
  join public.go_force_session_participants p
    on p.session_id = session_row.id and p.account_id = l.participant_account_id
  where l.pack_id = target_pack and p.active = true;

  if active_count > 0 and locked_active_count >= active_count then
    auto_closed := true;
    round_outcome := public._go_force_close_pack_internal(target_pack);
  end if;

  return jsonb_build_object(
    'packId', target_pack,
    'lockedIn', true,
    'autoClosed', auto_closed,
    'roundOutcome', round_outcome
  );
end;
$$;
revoke all on function public.go_force_submit_pack_selection(uuid, uuid[]) from public;
grant execute on function public.go_force_submit_pack_selection(uuid, uuid[]) to authenticated;

create or replace function public.go_force_unlock_pack_selection(target_pack uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pack_row public.go_force_packs%rowtype;
  round_row public.go_force_rounds%rowtype;
  session_row public.go_force_sessions%rowtype;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHORIZED'; end if;

  select * into pack_row from public.go_force_packs where id = target_pack for update;
  if not found then raise exception 'PACK_NOT_FOUND'; end if;

  select * into round_row from public.go_force_rounds where id = pack_row.round_id for update;
  select * into session_row from public.go_force_sessions where id = round_row.session_id for update;

  if session_row.status <> 'live' or round_row.status <> 'active' then
    raise exception 'PACK_NOT_OPEN';
  end if;
  if pack_row.closed_at is not null then
    raise exception 'PACK_ALREADY_CLOSED';
  end if;
  if pack_row.voting_deadline_at is not null and clock_timestamp() >= pack_row.voting_deadline_at then
    raise exception 'PACK_TIMER_EXPIRED';
  end if;
  if not public.go_force_is_participant(session_row.id) then
    raise exception 'NOT_ACTIVE_PARTICIPANT';
  end if;

  delete from public.go_force_pack_lock_ins
  where pack_id = target_pack
    and participant_account_id = auth.uid();

  return jsonb_build_object('packId', target_pack, 'unlocked', true);
end;
$$;
revoke all on function public.go_force_unlock_pack_selection(uuid) from public;
grant execute on function public.go_force_unlock_pack_selection(uuid) to authenticated;

create or replace function public.go_force_close_pack(target_pack uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_id_value uuid;
  deadline_at timestamptz;
begin
  select r.session_id, p.voting_deadline_at
  into session_id_value, deadline_at
  from public.go_force_packs p
  join public.go_force_rounds r on r.id = p.round_id
  where p.id = target_pack;

  if session_id_value is null then raise exception 'PACK_NOT_FOUND'; end if;
  if auth.uid() is null or (
    not public.go_force_is_facilitator(session_id_value)
    and not (
      public.go_force_is_participant(session_id_value)
      and deadline_at is not null
      and clock_timestamp() >= deadline_at
    )
  ) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  return public._go_force_close_pack_internal(target_pack);
end;
$$;
revoke all on function public.go_force_close_pack(uuid) from public;
grant execute on function public.go_force_close_pack(uuid) to authenticated;

create or replace function public.go_force_expire_pack(target_pack uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pack_row public.go_force_packs%rowtype;
  session_id_value uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHORIZED'; end if;

  select r.session_id into session_id_value
  from public.go_force_packs p
  join public.go_force_rounds r on r.id = p.round_id
  where p.id = target_pack;

  if session_id_value is null then raise exception 'PACK_NOT_FOUND'; end if;
  if not public.go_force_can_view_live_session(session_id_value) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into pack_row from public.go_force_packs where id = target_pack;
  if pack_row.closed_at is not null then
    return jsonb_build_object('packId', target_pack, 'closed', true);
  end if;
  if pack_row.voting_deadline_at is null or clock_timestamp() < pack_row.voting_deadline_at then
    raise exception 'TIMER_NOT_EXPIRED';
  end if;

  return public._go_force_close_pack_internal(target_pack);
end;
$$;
revoke all on function public.go_force_expire_pack(uuid) from public;
grant execute on function public.go_force_expire_pack(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Self-join & Active/Away RPCs
-- ---------------------------------------------------------------------------

create or replace function public.go_force_self_join_session(target_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.go_force_sessions%rowtype;
  account_row public.accounts%rowtype;
  roster_count integer;
  next_order integer;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHORIZED'; end if;

  select * into account_row
  from public.accounts
  where id = auth.uid() and status = 'active';
  if not found then raise exception 'ACTIVE_ACCOUNT_REQUIRED'; end if;

  select * into session_row
  from public.go_force_sessions
  where id = target_session
  for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;

  if session_row.status not in ('ready', 'live', 'final_ballot') then
    raise exception 'SESSION_NOT_JOINABLE';
  end if;
  if not session_row.self_join_enabled then
    raise exception 'SELF_JOIN_DISABLED';
  end if;

  if exists (
    select 1 from public.go_force_session_participants p
    where p.session_id = target_session and p.account_id = auth.uid()
  ) then
    update public.go_force_session_participants
    set active = true
    where session_id = target_session and account_id = auth.uid();
  else
    select count(*)::integer into roster_count
    from public.go_force_session_participants p
    where p.session_id = target_session;
    if roster_count >= 64 then raise exception 'ROSTER_FULL'; end if;

    select coalesce(max(roster_order), 0) + 1 into next_order
    from public.go_force_session_participants p
    where p.session_id = target_session;

    insert into public.go_force_session_participants (
      session_id, account_id, display_name_snapshot, roster_order, active
    )
    values (
      target_session,
      account_row.id,
      coalesce(nullif(trim(account_row.display_name), ''), account_row.username, 'Player'),
      next_order,
      true
    );
  end if;

  return jsonb_build_object('sessionId', target_session, 'accountId', auth.uid(), 'active', true);
end;
$$;
revoke all on function public.go_force_self_join_session(uuid) from public;
grant execute on function public.go_force_self_join_session(uuid) to authenticated;

create or replace function public.go_force_set_self_join(
  target_session uuid,
  enabled boolean
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  session_row public.go_force_sessions%rowtype;
  clean_enabled boolean := coalesce(enabled, false);
begin
  if auth.uid() is null or not public.go_force_is_facilitator(target_session) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into session_row
  from public.go_force_sessions
  where id = target_session
  for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if session_row.status not in ('ready', 'live', 'final_ballot') then
    raise exception 'SESSION_NOT_OPEN';
  end if;

  update public.go_force_sessions
  set self_join_enabled = clean_enabled, updated_at = clock_timestamp()
  where id = target_session;

  return clean_enabled;
end;
$$;
revoke all on function public.go_force_set_self_join(uuid, boolean) from public;
grant execute on function public.go_force_set_self_join(uuid, boolean) to authenticated;

create or replace function public.go_force_set_participant_active(
  target_session uuid,
  target_account uuid,
  is_active boolean
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.go_force_sessions%rowtype;
  clean_active boolean := coalesce(is_active, false);
  open_pack_id uuid;
  active_count integer;
  locked_active_count integer;
  submitted_active_count integer;
  total_submitted_count integer;
  auto_closed boolean := false;
begin
  if auth.uid() is null or (
    auth.uid() <> target_account
    and not public.go_force_is_facilitator(target_session)
  ) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into session_row
  from public.go_force_sessions
  where id = target_session
  for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if session_row.status not in ('ready', 'live', 'final_ballot') then
    raise exception 'SESSION_NOT_OPEN';
  end if;

  update public.go_force_session_participants
  set active = clean_active
  where session_id = target_session and account_id = target_account;

  if not found then raise exception 'PARTICIPANT_NOT_FOUND'; end if;

  if not clean_active then
    select count(*)::integer into active_count
    from public.go_force_session_participants p
    where p.session_id = target_session and p.active = true;

    if session_row.status = 'live' and active_count > 0 then
      select p.id into open_pack_id
      from public.go_force_packs p
      join public.go_force_rounds r on r.id = p.round_id
      where r.session_id = target_session
        and r.status = 'active'
        and p.closed_at is null
      limit 1;

      if open_pack_id is not null then
        select count(*)::integer into locked_active_count
        from public.go_force_pack_lock_ins l
        join public.go_force_session_participants sp
          on sp.session_id = target_session and sp.account_id = l.participant_account_id
        where l.pack_id = open_pack_id and sp.active = true;

        if locked_active_count >= active_count then
          perform public._go_force_close_pack_internal(open_pack_id);
          auto_closed := true;
        end if;
      end if;
    elsif session_row.status = 'final_ballot' and active_count > 0 then
      select count(*)::integer into total_submitted_count
      from public.go_force_final_ballot_votes v
      where v.session_id = target_session
        and v.submitted_at is not null
        and v.finalist_game_id is not null;

      select count(*)::integer into submitted_active_count
      from public.go_force_final_ballot_votes v
      join public.go_force_session_participants sp
        on sp.session_id = target_session and sp.account_id = v.participant_account_id
      where v.session_id = target_session
        and v.submitted_at is not null
        and sp.active = true;

      if total_submitted_count >= 1 and submitted_active_count >= active_count then
        perform public._go_force_close_final_ballot_internal(target_session);
        auto_closed := true;
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'sessionId', target_session,
    'accountId', target_account,
    'active', clean_active,
    'autoClosed', auto_closed
  );
end;
$$;
revoke all on function public.go_force_set_participant_active(uuid, uuid, boolean) from public;
grant execute on function public.go_force_set_participant_active(uuid, uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Final Ballot RPCs (no 80% global threshold, active-only auto-close)
-- ---------------------------------------------------------------------------

create or replace function public.go_force_submit_final_ballot(
  target_session uuid,
  target_game uuid,
  target_remark text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.go_force_sessions%rowtype;
  clean_remark text;
  is_finalist boolean := false;
  active_count integer;
  submitted_active_count integer;
  auto_closed boolean := false;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHORIZED'; end if;
  select * into session_row from public.go_force_sessions where id = target_session for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if session_row.status <> 'final_ballot' then raise exception 'BALLOT_NOT_OPEN'; end if;
  if not public.go_force_is_participant(target_session) then raise exception 'NOT_A_PARTICIPANT'; end if;

  select (
    exists (
      select 1
      from public.go_force_pack_cards pc
      join public.go_force_rounds r on r.id = pc.round_id
      where r.session_id = target_session
        and r.round_number = 3
        and pc.session_game_id = target_game
        and pc.advancement_outcome = 'advanced'
    )
    or exists (
      select 1
      from public.go_force_selections sel
      join public.go_force_rounds r on r.id = sel.round_id
      where r.session_id = target_session
        and r.round_number = 3
        and sel.session_game_id = target_game
        and sel.advancement_outcome = 'advanced'
    )
  ) into is_finalist;

  if not is_finalist then raise exception 'NOT_A_FINALIST'; end if;

  if exists (
    select 1 from public.go_force_final_ballot_votes v
    where v.session_id = target_session and v.participant_account_id = auth.uid()
  ) then raise exception 'BALLOT_ALREADY_SUBMITTED'; end if;

  clean_remark := nullif(trim(coalesce(target_remark, '')), '');
  if clean_remark is not null and length(clean_remark) > 500 then
    raise exception 'REMARK_TOO_LONG';
  end if;

  insert into public.go_force_final_ballot_votes (
    session_id, participant_account_id, finalist_game_id, remark, submitted_at
  ) values (target_session, auth.uid(), target_game, clean_remark, clock_timestamp());

  select count(*)::integer into active_count
  from public.go_force_session_participants p
  where p.session_id = target_session and p.active = true;

  select count(*)::integer into submitted_active_count
  from public.go_force_final_ballot_votes v
  join public.go_force_session_participants p
    on p.session_id = target_session and p.account_id = v.participant_account_id
  where v.session_id = target_session
    and v.submitted_at is not null
    and p.active = true;

  if active_count > 0 and submitted_active_count >= active_count then
    perform public._go_force_close_final_ballot_internal(target_session);
    auto_closed := true;
  end if;

  return jsonb_build_object(
    'sessionId', target_session,
    'finalistGameId', target_game,
    'autoClosed', auto_closed
  );
end;
$$;
revoke all on function public.go_force_submit_final_ballot(uuid, uuid, text) from public;
grant execute on function public.go_force_submit_final_ballot(uuid, uuid, text) to authenticated;

create or replace function public.go_force_close_final_ballot(target_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.go_force_sessions%rowtype;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHORIZED'; end if;

  select * into session_row from public.go_force_sessions where id = target_session;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;

  if not public.go_force_is_facilitator(target_session)
     and not (
       public.go_force_is_participant(target_session)
       and session_row.final_ballot_deadline_at is not null
       and clock_timestamp() >= session_row.final_ballot_deadline_at
     ) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  return public._go_force_close_final_ballot_internal(target_session);
end;
$$;
revoke all on function public.go_force_close_final_ballot(uuid) from public;
grant execute on function public.go_force_close_final_ballot(uuid) to authenticated;

create or replace function public.go_force_expire_final_ballot(target_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.go_force_sessions%rowtype;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHORIZED'; end if;
  select * into session_row from public.go_force_sessions where id = target_session;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if not public.go_force_can_view_live_session(target_session) then
    raise exception 'NOT_AUTHORIZED';
  end if;

  if session_row.status <> 'final_ballot' then
    return jsonb_build_object('closed', true);
  end if;
  if session_row.final_ballot_deadline_at is null
     or clock_timestamp() < session_row.final_ballot_deadline_at then
    raise exception 'TIMER_NOT_EXPIRED';
  end if;

  perform public._go_force_close_final_ballot_internal(target_session);
  return jsonb_build_object('closed', true);
end;
$$;
revoke all on function public.go_force_expire_final_ballot(uuid) from public;
grant execute on function public.go_force_expire_final_ballot(uuid) to authenticated;
