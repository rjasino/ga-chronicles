-- Go Force balanced pack distribution & extra packs (Spec 019)

alter table public.go_force_annual_games
  add column if not exists balanced_pack boolean not null default false;

update public.go_force_annual_games
set balanced_pack = true
where regexp_replace(lower(trim(title)), '\s+', ' ', 'g') in (
  '007 first light',
  'control resonant',
  'grand theft auto vi',
  'phantom blade zero',
  'resident evil requiem',
  'the legend of zelda ocarina of time'
);

alter table public.go_force_session_games
  add column if not exists balanced_pack_snapshot boolean not null default false;

alter table public.go_force_packs
  add column if not exists is_extra_pack boolean not null default false;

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

  insert into public.go_force_session_games (
    session_id,
    annual_game_id,
    title_snapshot,
    source_year,
    display_order,
    balanced_pack_snapshot
  )
  select target_session, ag.id, ag.title, ag.goty_year,
         row_number() over (order by ag.display_order, lower(ag.title))::integer,
         ag.balanced_pack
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
-- 1. Pack Open RPC: allow 1..pack_size cards and persist is_extra_pack
-- ---------------------------------------------------------------------------

drop function if exists public.go_force_open_pack(uuid, uuid[]);

create or replace function public.go_force_open_pack(
  target_session uuid,
  shuffled_card_game_ids uuid[],
  is_extra_pack boolean default false
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  session_row public.go_force_sessions%rowtype;
  active_round public.go_force_rounds%rowtype;
  remaining_pool uuid[];
  max_count integer;
  card_count integer;
  distinct_input_count integer;
  valid_input_count integer;
  next_pack_number integer;
  voting_timed boolean;
  voting_secs integer;
  deadline_value timestamptz;
  new_pack_id uuid;
  cards_json jsonb;
  extra_flag boolean := coalesce(is_extra_pack, false);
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

  max_count := least(active_round.pack_size, cardinality(remaining_pool));
  card_count := coalesce(cardinality(shuffled_card_game_ids), 0);

  if shuffled_card_game_ids is null or card_count < 1 or card_count > max_count then
    raise exception 'INVALID_PACK_CARDS';
  end if;

  if extra_flag and (
    card_count <> 1
    or not exists (
      select 1
      from public.go_force_session_games sg
      where sg.session_id = target_session
        and sg.id = shuffled_card_game_ids[1]
        and sg.balanced_pack_snapshot
    )
    or exists (
      select 1
      from public.go_force_session_games sg
      where sg.session_id = target_session
        and sg.id = any(remaining_pool)
        and not sg.balanced_pack_snapshot
    )
  ) then
    raise exception 'INVALID_PACK_CARDS';
  end if;

  select count(distinct x)::integer into distinct_input_count
  from unnest(shuffled_card_game_ids) as x;
  if distinct_input_count <> card_count then
    raise exception 'INVALID_PACK_CARDS';
  end if;

  select count(*)::integer into valid_input_count
  from unnest(shuffled_card_game_ids) as x
  where x = any(remaining_pool);
  if valid_input_count <> card_count then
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

  insert into public.go_force_packs (round_id, pack_number, is_extra_pack, opened_at, voting_deadline_at)
  values (active_round.id, next_pack_number, extra_flag, clock_timestamp(), deadline_value)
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
    'isExtraPack', extra_flag,
    'round', active_round.round_number,
    'votingDeadlineAt', deadline_value,
    'cards', cards_json
  );
end;
$$;
revoke all on function public.go_force_open_pack(uuid, uuid[], boolean) from public;
grant execute on function public.go_force_open_pack(uuid, uuid[], boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Pack Close Resolution: extra-pack automatic GOTY Call vs void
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
  extra_card_game_id uuid;
  has_extra_go_vote boolean := false;
  applied_extra_count integer := 0;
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

    if pack_row.is_extra_pack then
      select case
        when exists (select 1 from public.go_force_goty_calls gc where gc.pack_id = target_pack and gc.outcome = 'succeeded') then 'succeeded'
        when not exists (select 1 from public.go_force_pack_votes v where v.pack_id = target_pack) then 'void'
        else 'none'
      end into goty_call_outcome;
    else
      select case
        when exists (select 1 from public.go_force_goty_calls gc where gc.pack_id = target_pack and gc.outcome = 'succeeded') then 'succeeded'
        when exists (select 1 from public.go_force_goty_calls gc where gc.pack_id = target_pack and gc.outcome = 'clashed') then 'clashed'
        else 'none'
      end into goty_call_outcome;
    end if;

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

  if pack_row.is_extra_pack then
    select c.session_game_id into extra_card_game_id
    from public.go_force_pack_cards c
    where c.pack_id = target_pack
    order by c.card_order asc
    limit 1;

    select exists (
      select 1 from public.go_force_pack_votes v
      where v.pack_id = target_pack
    ) into has_extra_go_vote;

    delete from public.go_force_goty_calls
    where pack_id = target_pack
      and outcome = 'pending';

    if has_extra_go_vote and extra_card_game_id is not null then
      with eligible_callers as (
        select p.account_id
        from public.go_force_session_participants p
        where p.session_id = session_row.id
          and p.active = true
          and p.goty_call_used = false
        for update
      ),
      inserted_calls as (
        insert into public.go_force_goty_calls (
          session_id,
          round_number,
          pack_id,
          is_final_ballot,
          caller_account_id,
          session_game_id,
          outcome,
          created_at,
          updated_at,
          resolved_at
        )
        select
          session_row.id,
          round_row.round_number,
          target_pack,
          false,
          ec.account_id,
          extra_card_game_id,
          'succeeded',
          closed_at_value,
          closed_at_value,
          closed_at_value
        from eligible_callers ec
        on conflict (pack_id, caller_account_id) where pack_id is not null do update
        set session_game_id = excluded.session_game_id,
            outcome = 'succeeded',
            resolved_at = closed_at_value,
            updated_at = closed_at_value
        returning id, caller_account_id, session_game_id
      ),
      inserted_endorsements as (
        insert into public.go_force_goty_endorsements (
          session_id,
          session_game_id,
          source_call_id,
          caller_account_id,
          source_round_number,
          source_pack_id,
          created_at
        )
        select
          session_row.id,
          ic.session_game_id,
          ic.id,
          ic.caller_account_id,
          round_row.round_number,
          target_pack,
          closed_at_value
        from inserted_calls ic
        on conflict (source_call_id) do nothing
      ),
      marked_used as (
        update public.go_force_session_participants p
        set goty_call_used = true
        from inserted_calls ic
        where p.session_id = session_row.id
          and p.account_id = ic.caller_account_id
      )
      select count(*)::integer into applied_extra_count
      from inserted_calls;

      if applied_extra_count > 0 then
        goty_call_outcome := 'succeeded';
      else
        goty_call_outcome := 'none';
      end if;
    else
      goty_call_outcome := 'void';
    end if;
  else
    -- Normal pack: resolve GOTY Calls whose caller's pack lock-in is included in this close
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
-- 3. Pack Submission RPC: ignore manual GOTY Call for extra packs
-- ---------------------------------------------------------------------------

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
  effective_goty_call_game_id uuid;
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

  effective_goty_call_game_id := case
    when pack_row.is_extra_pack then null
    else target_goty_call_game_id
  end;

  if effective_goty_call_game_id is not null then
    if participant_row.goty_call_used then
      raise exception 'GOTY_CALL_ALREADY_USED';
    end if;
    if not (effective_goty_call_game_id = any(clean_game_ids)) then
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

  if effective_goty_call_game_id is not null then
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
      effective_goty_call_game_id,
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
