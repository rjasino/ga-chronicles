begin;
select plan(20);

create function pg_temp.prepare_goty_call_case(
  target_session uuid,
  target_round uuid,
  target_pack uuid,
  target_game_one uuid,
  target_game_two uuid,
  target_year integer,
  target_session_status text,
  target_round_number integer
)
returns void language plpgsql as $$
begin
  insert into public.go_force_sessions (
    id, goty_year, game_master_id, status, session_mode, started_at
  ) values (
    target_session, target_year, '10000000-0000-4000-8000-000000000004',
    target_session_status, 'packs', now()
  );

  insert into public.go_force_session_participants (
    session_id, account_id, display_name_snapshot, roster_order
  ) values
    (target_session, '10000000-0000-4000-8000-000000000001', 'Player 1', 1),
    (target_session, '10000000-0000-4000-8000-000000000002', 'Player 2', 2);

  insert into public.go_force_session_games (
    id, session_id, title_snapshot, source_year, display_order
  ) values
    (target_game_one, target_session, 'Call Test Game 1', target_year, 1),
    (target_game_two, target_session, 'Call Test Game 2', target_year, 2);

  insert into public.go_force_rounds (
    id, session_id, round_number, status, pack_size, go_limit, started_at
  ) values (
    target_round, target_session, target_round_number,
    case when target_session_status = 'live' then 'active' else 'complete' end,
    2, 2, now()
  );

  insert into public.go_force_packs (id, round_id, pack_number, closed_at)
  values (
    target_pack, target_round, 1,
    case when target_session_status = 'live' then null else now() end
  );

  insert into public.go_force_pack_cards (
    pack_id, round_id, session_game_id, card_order, advancement_outcome
  ) values
    (
      target_pack, target_round, target_game_one, 1,
      case when target_session_status = 'live' then 'pending' else 'advanced' end
    ),
    (
      target_pack, target_round, target_game_two, 2,
      case when target_session_status = 'live' then 'pending' else 'advanced' end
    );
end;
$$;

select pg_temp.prepare_goty_call_case(
  '40000000-0000-4000-8000-000000000201',
  '42000000-0000-4000-8000-000000000201',
  '43000000-0000-4000-8000-000000000201',
  '41000000-0000-4000-8000-000000000201',
  '41000000-0000-4000-8000-000000000202',
  2098,
  'live',
  1
);
select pg_temp.prepare_goty_call_case(
  '40000000-0000-4000-8000-000000000202',
  '42000000-0000-4000-8000-000000000202',
  '43000000-0000-4000-8000-000000000202',
  '41000000-0000-4000-8000-000000000203',
  '41000000-0000-4000-8000-000000000204',
  2097,
  'live',
  1
);
select pg_temp.prepare_goty_call_case(
  '40000000-0000-4000-8000-000000000203',
  '42000000-0000-4000-8000-000000000203',
  '43000000-0000-4000-8000-000000000203',
  '41000000-0000-4000-8000-000000000205',
  '41000000-0000-4000-8000-000000000206',
  2096,
  'final_ballot',
  3
);

select ok(
  has_table_privilege('authenticated', 'public.go_force_goty_calls', 'SELECT'),
  'authenticated can query GOTY Calls under RLS'
);
select ok(
  has_table_privilege('anon', 'public.go_force_goty_endorsements', 'SELECT'),
  'anonymous viewers can query endorsements under RLS'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.go_force_submit_pack_selection(
    '43000000-0000-4000-8000-000000000201',
    array['41000000-0000-4000-8000-000000000201'::uuid],
    '41000000-0000-4000-8000-000000000201'
  )$$,
  'a participant can submit a GOTY Call with a Go vote'
);
select is(
  (select count(*)::integer from public.go_force_goty_calls
   where session_id = '40000000-0000-4000-8000-000000000201'),
  1,
  'the caller can see their pending Call'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select is(
  (select count(*)::integer from public.go_force_goty_calls
   where session_id = '40000000-0000-4000-8000-000000000201'),
  0,
  'another participant cannot see a pending pack Call'
);
select lives_ok(
  $$select public.go_force_submit_pack_selection(
    '43000000-0000-4000-8000-000000000201',
    array['41000000-0000-4000-8000-000000000202'::uuid]
  )$$,
  'the second participant can lock in without a Call'
);
select is(
  (select outcome from public.go_force_goty_calls
   where session_id = '40000000-0000-4000-8000-000000000201'),
  'succeeded',
  'a single pack Call succeeds when the pack closes'
);
select is(
  (select count(*)::integer from public.go_force_goty_endorsements
   where session_id = '40000000-0000-4000-8000-000000000201'),
  1,
  'a successful pack Call creates an endorsement'
);
select is(
  (select goty_call_used from public.go_force_session_participants
   where session_id = '40000000-0000-4000-8000-000000000201'
     and account_id = '10000000-0000-4000-8000-000000000001'),
  true,
  'a successful Call spends the participant token'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.go_force_submit_pack_selection(
    '43000000-0000-4000-8000-000000000202',
    array['41000000-0000-4000-8000-000000000203'::uuid],
    '41000000-0000-4000-8000-000000000203'
  )$$,
  'the first participant can submit a Call in a separate session'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select lives_ok(
  $$select public.go_force_submit_pack_selection(
    '43000000-0000-4000-8000-000000000202',
    array['41000000-0000-4000-8000-000000000204'::uuid],
    '41000000-0000-4000-8000-000000000204'
  )$$,
  'the second participant can submit a competing Call'
);
select is(
  (select count(*)::integer from public.go_force_goty_calls
   where session_id = '40000000-0000-4000-8000-000000000202'
     and outcome = 'clashed'),
  2,
  'multiple pack Calls clash when the pack closes'
);
select is(
  (select count(*)::integer from public.go_force_goty_endorsements
   where session_id = '40000000-0000-4000-8000-000000000202'),
  0,
  'clashed Calls do not create endorsements'
);
select is(
  (select count(*)::integer from public.go_force_session_participants
   where session_id = '40000000-0000-4000-8000-000000000202'
     and goty_call_used),
  0,
  'clashed Calls refund both participants tokens'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.go_force_submit_final_ballot(
    '40000000-0000-4000-8000-000000000203',
    '41000000-0000-4000-8000-000000000205',
    null,
    '41000000-0000-4000-8000-000000000205'
  )$$,
  'a participant can submit a final-ballot Call for a finalist'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select is(
  (select count(*)::integer from public.go_force_goty_calls
   where session_id = '40000000-0000-4000-8000-000000000203'),
  0,
  'another participant cannot see a pending final-ballot Call'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select lives_ok(
  $$select public.go_force_close_final_ballot('40000000-0000-4000-8000-000000000203')$$,
  'the facilitator can close the final ballot with a pending Call'
);
select is(
  (select outcome from public.go_force_goty_calls
   where session_id = '40000000-0000-4000-8000-000000000203'),
  'succeeded',
  'a single final-ballot Call succeeds when the ballot closes'
);
select is(
  (select resolved_at is not null from public.go_force_goty_calls
   where session_id = '40000000-0000-4000-8000-000000000203'),
  true,
  'final-ballot Call resolution records its timestamp'
);
select is(
  (select count(*)::integer from public.go_force_goty_endorsements
   where session_id = '40000000-0000-4000-8000-000000000203'),
  1,
  'a successful final-ballot Call creates an endorsement'
);

select * from finish();
rollback;
