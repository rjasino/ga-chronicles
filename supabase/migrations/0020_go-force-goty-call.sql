-- Go Force GOTY Call Mechanic
-- Adds single-use GOTY Call tokens per session participant, secret pack/final-ballot
-- Call submissions with RLS secrecy before close, atomic solo-success vs. multi-Call-clash
-- resolution on pack/final-ballot close, persistent Endorsements, and separate/combined tallies.

-- ---------------------------------------------------------------------------
-- 1. Schema extensions & new tables
-- ---------------------------------------------------------------------------

alter table public.go_force_session_participants
  add column if not exists goty_call_used boolean not null default false;

alter table public.go_force_results
  add column if not exists ordinary_vote_totals jsonb not null default '{}'::jsonb,
  add column if not exists endorsement_totals jsonb not null default '{}'::jsonb;

create table if not exists public.go_force_goty_calls (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.go_force_sessions(id) on delete cascade,
  round_number integer null check (round_number in (1, 2, 3)),
  pack_id uuid null references public.go_force_packs(id) on delete cascade,
  is_final_ballot boolean not null default false,
  caller_account_id uuid not null references public.accounts(id) on delete cascade,
  session_game_id uuid not null references public.go_force_session_games(id) on delete cascade,
  outcome text not null default 'pending' check (outcome in ('pending', 'succeeded', 'clashed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz null,
  constraint go_force_goty_calls_scope_check check (
    (is_final_ballot = false and pack_id is not null and round_number is not null)
    or (is_final_ballot = true and pack_id is null and round_number is null)
  )
);

create unique index if not exists go_force_goty_calls_pack_caller_uniq
  on public.go_force_goty_calls (pack_id, caller_account_id)
  where pack_id is not null;

create unique index if not exists go_force_goty_calls_ballot_caller_uniq
  on public.go_force_goty_calls (session_id, caller_account_id)
  where is_final_ballot = true;

create index if not exists go_force_goty_calls_session_idx
  on public.go_force_goty_calls (session_id, outcome, created_at);

create table if not exists public.go_force_goty_endorsements (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.go_force_sessions(id) on delete cascade,
  session_game_id uuid not null references public.go_force_session_games(id) on delete cascade,
  source_call_id uuid not null unique references public.go_force_goty_calls(id) on delete cascade,
  caller_account_id uuid not null references public.accounts(id) on delete cascade,
  source_round_number integer null check (source_round_number in (1, 2, 3)),
  source_pack_id uuid null references public.go_force_packs(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists go_force_goty_endorsements_session_game_idx
  on public.go_force_goty_endorsements (session_id, session_game_id);

-- ---------------------------------------------------------------------------
-- 2. RLS & Secrecy Policies
-- ---------------------------------------------------------------------------

alter table public.go_force_goty_calls enable row level security;
alter table public.go_force_goty_endorsements enable row level security;

drop policy if exists "go_force_goty_calls_select" on public.go_force_goty_calls;
create policy "go_force_goty_calls_select"
  on public.go_force_goty_calls
  for select
  to authenticated, anon
  using (
    caller_account_id = auth.uid()
    or (
      (
        public.go_force_can_view_live_session(session_id)
        or exists (
          select 1 from public.go_force_results res
          where res.session_id = go_force_goty_calls.session_id
            and res.results_visible = true
        )
      )
      and (
        (is_final_ballot = false and pack_id is not null and public.go_force_pack_is_closed(pack_id))
        or (
          is_final_ballot = true
          and exists (
            select 1 from public.go_force_sessions s
            where s.id = go_force_goty_calls.session_id
              and s.status in ('complete', 'stopped_no_finalists', 'incomplete_vote_threshold')
          )
        )
      )
    )
  );

drop policy if exists "go_force_goty_endorsements_select" on public.go_force_goty_endorsements;
create policy "go_force_goty_endorsements_select"
  on public.go_force_goty_endorsements
  for select
  to authenticated, anon
  using (
    public.go_force_can_view_live_session(session_id)
    or exists (
      select 1 from public.go_force_results res
      where res.session_id = go_force_goty_endorsements.session_id
        and res.results_visible = true
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Pack Close Resolution (with GOTY Call Solo-Success / Clash)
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
  included_call_ids uuid[];
  included_call_count integer := 0;
  winning_call public.go_force_goty_calls%rowtype;
  goty_call_outcome text := 'none';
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

    select case
      when exists (select 1 from public.go_force_goty_calls gc where gc.pack_id = target_pack and gc.outcome = 'succeeded') then 'succeeded'
      when exists (select 1 from public.go_force_goty_calls gc where gc.pack_id = target_pack and gc.outcome = 'clashed') then 'clashed'
      else 'none'
    end into goty_call_outcome;

    return jsonb_build_object(
      'packId', target_pack,
      'closed', true,
      'roundComplete', round_row.status = 'complete',
      'advancedCount', advanced_in_pack,
      'sessionStatus', session_row.status,
      'nextRound', null,
      'gotyCallOutcome', goty_call_outcome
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

  -- Resolve GOTY Calls whose caller's pack lock-in is included in this close
  select coalesce(array_agg(gc.id), '{}'::uuid[]) into included_call_ids
  from public.go_force_goty_calls gc
  where gc.pack_id = target_pack
    and gc.outcome = 'pending'
    and exists (
      select 1 from public.go_force_pack_lock_ins l
      where l.pack_id = target_pack
        and l.participant_account_id = gc.caller_account_id
    );

  included_call_count := coalesce(cardinality(included_call_ids), 0);

  if included_call_count = 1 then
    goty_call_outcome := 'succeeded';
    update public.go_force_goty_calls
    set outcome = 'succeeded',
        resolved_at = closed_at_value,
        updated_at = closed_at_value
    where id = included_call_ids[1]
    returning * into winning_call;

    update public.go_force_session_participants
    set goty_call_used = true
    where session_id = session_row.id
      and account_id = winning_call.caller_account_id;

    insert into public.go_force_goty_endorsements (
      session_id,
      session_game_id,
      source_call_id,
      caller_account_id,
      source_round_number,
      source_pack_id,
      created_at
    ) values (
      session_row.id,
      winning_call.session_game_id,
      winning_call.id,
      winning_call.caller_account_id,
      round_row.round_number,
      target_pack,
      closed_at_value
    )
    on conflict (source_call_id) do nothing;
  elsif included_call_count >= 2 then
    goty_call_outcome := 'clashed';
    update public.go_force_goty_calls
    set outcome = 'clashed',
        resolved_at = closed_at_value,
        updated_at = closed_at_value
    where id = any(included_call_ids);
  end if;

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
      'nextRound', null,
      'gotyCallOutcome', goty_call_outcome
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
    'nextRound', next_round,
    'gotyCallOutcome', goty_call_outcome
  );
end;
$$;
revoke all on function public._go_force_close_pack_internal(uuid) from public;

-- ---------------------------------------------------------------------------
-- 4. Pack Submission & Unlock RPCs (with GOTY Call support)
-- ---------------------------------------------------------------------------

drop function if exists public.go_force_submit_pack_selection(uuid, uuid[]);
create or replace function public.go_force_submit_pack_selection(
  target_pack uuid,
  selected_game_ids uuid[] default '{}'::uuid[],
  target_goty_call_game_id uuid default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pack_row public.go_force_packs%rowtype;
  round_row public.go_force_rounds%rowtype;
  session_row public.go_force_sessions%rowtype;
  participant_row public.go_force_session_participants%rowtype;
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

  select * into participant_row
  from public.go_force_session_participants p
  where p.session_id = session_row.id
    and p.account_id = auth.uid()
  for update;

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

  if target_goty_call_game_id is not null then
    if participant_row.goty_call_used then
      raise exception 'GOTY_CALL_ALREADY_USED';
    end if;
    if not (target_goty_call_game_id = any(clean_game_ids)) then
      raise exception 'GOTY_CALL_REQUIRES_GO_VOTE';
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

  if target_goty_call_game_id is not null then
    insert into public.go_force_goty_calls (
      session_id,
      round_number,
      pack_id,
      is_final_ballot,
      caller_account_id,
      session_game_id,
      outcome,
      updated_at
    ) values (
      session_row.id,
      round_row.round_number,
      target_pack,
      false,
      auth.uid(),
      target_goty_call_game_id,
      'pending',
      clock_timestamp()
    )
    on conflict (pack_id, caller_account_id) where pack_id is not null do update
    set session_game_id = excluded.session_game_id,
        updated_at = excluded.updated_at;
  else
    delete from public.go_force_goty_calls
    where pack_id = target_pack
      and caller_account_id = auth.uid()
      and outcome = 'pending';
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
revoke all on function public.go_force_submit_pack_selection(uuid, uuid[], uuid) from public;
grant execute on function public.go_force_submit_pack_selection(uuid, uuid[], uuid) to authenticated;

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

  delete from public.go_force_goty_calls
  where pack_id = target_pack
    and caller_account_id = auth.uid()
    and outcome = 'pending';

  return jsonb_build_object('packId', target_pack, 'unlocked', true);
end;
$$;
revoke all on function public.go_force_unlock_pack_selection(uuid) from public;
grant execute on function public.go_force_unlock_pack_selection(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Final Ballot Close & Submission RPCs (with GOTY Call & Combined Tally)
-- ---------------------------------------------------------------------------

create or replace function public._go_force_close_final_ballot_internal(target_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.go_force_sessions%rowtype;
  ballot_closed_at timestamptz;
  submitted_votes_count integer;
  active_count integer;
  completion numeric(5, 2);
  winner_ids uuid[];
  ordinary_tally jsonb;
  endorsement_tally jsonb;
  combined_tally jsonb;
  ballot_call_ids uuid[];
  ballot_call_count integer := 0;
  winning_call public.go_force_goty_calls%rowtype;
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

  -- Resolve Final Ballot GOTY Calls
  select coalesce(array_agg(gc.id), '{}'::uuid[]) into ballot_call_ids
  from public.go_force_goty_calls gc
  where gc.session_id = target_session
    and gc.is_final_ballot = true
    and gc.outcome = 'pending';

  ballot_call_count := coalesce(cardinality(ballot_call_ids), 0);

  if ballot_call_count = 1 then
    update public.go_force_goty_calls
    set outcome = 'succeeded',
        resolved_at = ballot_closed_at,
        updated_at = ballot_closed_at
    where id = ballot_call_ids[1]
    returning * into winning_call;

    update public.go_force_session_participants
    set goty_call_used = true
    where session_id = target_session
      and account_id = winning_call.caller_account_id;

    insert into public.go_force_goty_endorsements (
      session_id,
      session_game_id,
      source_call_id,
      caller_account_id,
      source_round_number,
      source_pack_id,
      created_at
    ) values (
      target_session,
      winning_call.session_game_id,
      winning_call.id,
      winning_call.caller_account_id,
      null,
      null,
      ballot_closed_at
    )
    on conflict (source_call_id) do nothing;
  elsif ballot_call_count >= 2 then
    update public.go_force_goty_calls
    set outcome = 'clashed',
        resolved_at = ballot_closed_at,
        updated_at = ballot_closed_at
    where id = any(ballot_call_ids);
  end if;

  select count(*)::integer into active_count
  from public.go_force_session_participants p
  where p.session_id = target_session and p.active = true;

  completion := case when active_count <= 0 then 100
    else round(least(100, (submitted_votes_count::numeric * 100) / active_count), 2) end;

  -- Ordinary vote totals
  select coalesce(jsonb_object_agg(finalist_game_id, total), '{}'::jsonb) into ordinary_tally
  from (
    select finalist_game_id, count(*)::integer as total
    from public.go_force_final_ballot_votes
    where session_id = target_session
      and submitted_at is not null
      and finalist_game_id is not null
    group by finalist_game_id
  ) ord_counts;

  -- Endorsement totals (restricted to finalists)
  with finalists as (
    select distinct pc.session_game_id as game_id
    from public.go_force_pack_cards pc
    join public.go_force_rounds r on r.id = pc.round_id
    where r.session_id = target_session and r.round_number = 3 and pc.advancement_outcome = 'advanced'
    union
    select distinct sel.session_game_id as game_id
    from public.go_force_selections sel
    join public.go_force_rounds r on r.id = sel.round_id
    where r.session_id = target_session and r.round_number = 3 and sel.advancement_outcome = 'advanced'
  )
  select coalesce(jsonb_object_agg(e.session_game_id, cnt), '{}'::jsonb) into endorsement_tally
  from (
    select ge.session_game_id, count(*)::integer as cnt
    from public.go_force_goty_endorsements ge
    join finalists f on f.game_id = ge.session_game_id
    where ge.session_id = target_session
    group by ge.session_game_id
  ) e;

  -- Combined totals (ordinary + endorsements)
  with finalists as (
    select distinct pc.session_game_id as game_id
    from public.go_force_pack_cards pc
    join public.go_force_rounds r on r.id = pc.round_id
    where r.session_id = target_session and r.round_number = 3 and pc.advancement_outcome = 'advanced'
    union
    select distinct sel.session_game_id as game_id
    from public.go_force_selections sel
    join public.go_force_rounds r on r.id = sel.round_id
    where r.session_id = target_session and r.round_number = 3 and sel.advancement_outcome = 'advanced'
  ),
  combined as (
    select
      f.game_id,
      coalesce((ordinary_tally ->> f.game_id::text)::integer, 0)
        + coalesce((endorsement_tally ->> f.game_id::text)::integer, 0) as total
    from finalists f
  )
  select
    coalesce((select jsonb_object_agg(game_id, total) from combined where total > 0), '{}'::jsonb),
    coalesce((select array_agg(game_id) from combined where total > 0 and total = (select max(total) from combined)), '{}'::uuid[])
  into combined_tally, winner_ids;

  update public.go_force_sessions
  set status = 'complete',
      completed_at = ballot_closed_at,
      vote_completion_percentage = completion,
      updated_at = ballot_closed_at
  where id = target_session;

  insert into public.go_force_results (
    session_id,
    winner_game_ids,
    final_vote_totals,
    ordinary_vote_totals,
    endorsement_totals
  )
  values (
    target_session,
    winner_ids,
    combined_tally,
    ordinary_tally,
    endorsement_tally
  )
  on conflict (session_id) do update
  set winner_game_ids = excluded.winner_game_ids,
      final_vote_totals = excluded.final_vote_totals,
      ordinary_vote_totals = excluded.ordinary_vote_totals,
      endorsement_totals = excluded.endorsement_totals,
      updated_at = ballot_closed_at;

  return jsonb_build_object(
    'status', 'complete',
    'completion', completion,
    'submitted', submitted_votes_count,
    'winners', winner_ids,
    'tally', combined_tally,
    'ordinaryTally', ordinary_tally,
    'endorsementTally', endorsement_tally
  );
end;
$$;
revoke all on function public._go_force_close_final_ballot_internal(uuid) from public;

drop function if exists public.go_force_submit_final_ballot(uuid, uuid, text);
create or replace function public.go_force_submit_final_ballot(
  target_session uuid,
  target_game uuid,
  target_remark text,
  target_goty_call_game_id uuid default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.go_force_sessions%rowtype;
  participant_row public.go_force_session_participants%rowtype;
  clean_remark text;
  is_finalist boolean := false;
  call_is_finalist boolean := false;
  active_count integer;
  submitted_active_count integer;
  auto_closed boolean := false;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHORIZED'; end if;
  select * into session_row from public.go_force_sessions where id = target_session for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if session_row.status <> 'final_ballot' then raise exception 'BALLOT_NOT_OPEN'; end if;
  if not public.go_force_is_participant(target_session) then raise exception 'NOT_A_PARTICIPANT'; end if;

  select * into participant_row
  from public.go_force_session_participants p
  where p.session_id = target_session
    and p.account_id = auth.uid()
  for update;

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

  if target_goty_call_game_id is not null then
    if participant_row.goty_call_used then
      raise exception 'GOTY_CALL_ALREADY_USED';
    end if;

    select (
      exists (
        select 1
        from public.go_force_pack_cards pc
        join public.go_force_rounds r on r.id = pc.round_id
        where r.session_id = target_session
          and r.round_number = 3
          and pc.session_game_id = target_goty_call_game_id
          and pc.advancement_outcome = 'advanced'
      )
      or exists (
        select 1
        from public.go_force_selections sel
        join public.go_force_rounds r on r.id = sel.round_id
        where r.session_id = target_session
          and r.round_number = 3
          and sel.session_game_id = target_goty_call_game_id
          and sel.advancement_outcome = 'advanced'
      )
    ) into call_is_finalist;

    if not call_is_finalist then
      raise exception 'GOTY_CALL_INVALID_TARGET';
    end if;
  end if;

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

  if target_goty_call_game_id is not null then
    insert into public.go_force_goty_calls (
      session_id,
      round_number,
      pack_id,
      is_final_ballot,
      caller_account_id,
      session_game_id,
      outcome,
      updated_at
    ) values (
      target_session,
      null,
      null,
      true,
      auth.uid(),
      target_goty_call_game_id,
      'pending',
      clock_timestamp()
    )
    on conflict (session_id, caller_account_id) where is_final_ballot = true do update
    set session_game_id = excluded.session_game_id,
        updated_at = excluded.updated_at;
  end if;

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
revoke all on function public.go_force_submit_final_ballot(uuid, uuid, text, uuid) from public;
grant execute on function public.go_force_submit_final_ballot(uuid, uuid, text, uuid) to authenticated;
