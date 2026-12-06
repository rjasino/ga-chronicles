begin;
select plan(15);

-- Setup 3 live pack sessions for balanced/extra pack tests:
--   ...301: RPC open validation & extra pack with a Go vote (both Active holders endorse)
--   ...302: Extra pack with NO Go vote (void, tokens kept)
--   ...303: Normal pack clash behavior unchanged
create function pg_temp.prepare_balanced_pack_case(
  target_session uuid,
  target_round uuid,
  target_game_one uuid,
  target_game_two uuid,
  target_year integer
)
returns void language plpgsql as $$
begin
  insert into public.go_force_sessions (
    id, goty_year, game_master_id, status, session_mode, started_at
  ) values (
    target_session, target_year, '10000000-0000-4000-8000-000000000004',
    'live', 'packs', now()
  );

  insert into public.go_force_session_participants (
    session_id, account_id, display_name_snapshot, roster_order
  ) values
    (target_session, '10000000-0000-4000-8000-000000000001', 'Player 1', 1),
    (target_session, '10000000-0000-4000-8000-000000000002', 'Player 2', 2);

  insert into public.go_force_session_games (
    id, session_id, title_snapshot, source_year, display_order
  ) values
    (target_game_one, target_session, '007 First Light', target_year, 1),
    (target_game_two, target_session, 'Grand Theft Auto VI', target_year, 2);

  insert into public.go_force_rounds (
    id, session_id, round_number, status, pack_size, go_limit, started_at
  ) values (
    target_round, target_session, 1, 'active', 5, 2, now()
  );
end;
$$;

select pg_temp.prepare_balanced_pack_case(
  '40000000-0000-4000-8000-000000000301',
  '42000000-0000-4000-8000-000000000301',
  '41000000-0000-4000-8000-000000000301',
  '41000000-0000-4000-8000-000000000302',
  2094
);

select pg_temp.prepare_balanced_pack_case(
  '40000000-0000-4000-8000-000000000302',
  '42000000-0000-4000-8000-000000000302',
  '41000000-0000-4000-8000-000000000303',
  '41000000-0000-4000-8000-000000000304',
  2093
);

select pg_temp.prepare_balanced_pack_case(
  '40000000-0000-4000-8000-000000000303',
  '42000000-0000-4000-8000-000000000305',
  '41000000-0000-4000-8000-000000000305',
  '41000000-0000-4000-8000-000000000306',
  2092
);

update public.go_force_session_games
set balanced_pack_snapshot = true
where session_id in (
  '40000000-0000-4000-8000-000000000301',
  '40000000-0000-4000-8000-000000000302'
);

update public.go_force_session_games
set balanced_pack_snapshot = true
where id = '41000000-0000-4000-8000-000000000305';

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);

-- T008: reject caller-supplied extra-pack flags unless the remaining pool is balanced-only
select throws_ok(
  $$select public.go_force_open_pack(
    '40000000-0000-4000-8000-000000000301',
    array[
      '41000000-0000-4000-8000-000000000301'::uuid,
      '41000000-0000-4000-8000-000000000302'::uuid
    ],
    true
  )$$,
  'INVALID_PACK_CARDS',
  'extra pack rejects more than one card'
);

select throws_ok(
  $$select public.go_force_open_pack(
    '40000000-0000-4000-8000-000000000303',
    array['41000000-0000-4000-8000-000000000305'::uuid],
    true
  )$$,
  'INVALID_PACK_CARDS',
  'extra pack rejects a balanced card while normal cards remain'
);

select throws_ok(
  $$select public.go_force_open_pack(
    '40000000-0000-4000-8000-000000000303',
    array['41000000-0000-4000-8000-000000000306'::uuid],
    true
  )$$,
  'INVALID_PACK_CARDS',
  'extra pack rejects an unbalanced card'
);

-- T008: accept 1-card extra pack and persist is_extra_pack
select lives_ok(
  $$select public.go_force_open_pack(
    '40000000-0000-4000-8000-000000000301',
    array['41000000-0000-4000-8000-000000000301'::uuid],
    true
  )$$,
  'go_force_open_pack accepts a single-card extra pack'
);

select is(
  (select is_extra_pack from public.go_force_packs
   where round_id = '42000000-0000-4000-8000-000000000301' and pack_number = 1),
  true,
  'go_force_packs.is_extra_pack is persisted as true'
);

-- T009: extra pack with a Go vote applies all Active holders' Calls and endorses
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.go_force_submit_pack_selection(
    (select id from public.go_force_packs where round_id = '42000000-0000-4000-8000-000000000301' and pack_number = 1),
    array['41000000-0000-4000-8000-000000000301'::uuid],
    '41000000-0000-4000-8000-000000000301'::uuid
  )$$,
  'player 1 votes Go on extra pack (manual call parameter ignored cleanly)'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select lives_ok(
  $$select public.go_force_submit_pack_selection(
    (select id from public.go_force_packs where round_id = '42000000-0000-4000-8000-000000000301' and pack_number = 1),
    '{}'::uuid[]
  )$$,
  'player 2 locks in pass on extra pack, triggering auto-close'
);

select is(
  (select count(*)::integer from public.go_force_goty_calls
   where session_id = '40000000-0000-4000-8000-000000000301' and outcome = 'succeeded'),
  2,
  'extra pack with a Go vote applies all Active holders Calls as succeeded'
);

select is(
  (select count(*)::integer from public.go_force_goty_endorsements
   where session_id = '40000000-0000-4000-8000-000000000301'),
  2,
  'extra pack with a Go vote creates endorsements for every Active holder'
);

select is(
  (select count(*)::integer from public.go_force_session_participants
   where session_id = '40000000-0000-4000-8000-000000000301' and goty_call_used = true),
  2,
  'extra pack with a Go vote spends all Active holders tokens'
);

-- T009: extra pack with NO Go vote is void and keeps tokens
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select lives_ok(
  $$select public.go_force_open_pack(
    '40000000-0000-4000-8000-000000000302',
    array['41000000-0000-4000-8000-000000000303'::uuid],
    true
  )$$,
  'open extra pack for void-call test'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select public.go_force_submit_pack_selection(
  (select id from public.go_force_packs where round_id = '42000000-0000-4000-8000-000000000302' and pack_number = 1),
  '{}'::uuid[]
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select public.go_force_submit_pack_selection(
  (select id from public.go_force_packs where round_id = '42000000-0000-4000-8000-000000000302' and pack_number = 1),
  '{}'::uuid[]
);

select is(
  (select count(*)::integer from public.go_force_goty_endorsements
   where session_id = '40000000-0000-4000-8000-000000000302'),
  0,
  'extra pack with no Go vote creates zero endorsements'
);

select is(
  (select count(*)::integer from public.go_force_session_participants
   where session_id = '40000000-0000-4000-8000-000000000302' and goty_call_used = true),
  0,
  'extra pack with no Go vote leaves all participant tokens unused'
);

-- T009: normal pack clash behavior unchanged (accepts short pack of 2 when pack_size is 5)
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select lives_ok(
  $$select public.go_force_open_pack(
    '40000000-0000-4000-8000-000000000303',
    array[
      '41000000-0000-4000-8000-000000000305'::uuid,
      '41000000-0000-4000-8000-000000000306'::uuid
    ],
    false
  )$$,
  'normal pack accepts fewer than pack_size cards'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select public.go_force_submit_pack_selection(
  (select id from public.go_force_packs where round_id = '42000000-0000-4000-8000-000000000305' and pack_number = 1),
  array['41000000-0000-4000-8000-000000000305'::uuid],
  '41000000-0000-4000-8000-000000000305'::uuid
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select public.go_force_submit_pack_selection(
  (select id from public.go_force_packs where round_id = '42000000-0000-4000-8000-000000000305' and pack_number = 1),
  array['41000000-0000-4000-8000-000000000306'::uuid],
  '41000000-0000-4000-8000-000000000306'::uuid
);

select is(
  (select count(*)::integer from public.go_force_goty_calls
   where session_id = '40000000-0000-4000-8000-000000000303' and outcome = 'clashed'),
  2,
  'normal pack still clashes when 2 players submit GOTY Calls'
);

select * from finish();
rollback;
