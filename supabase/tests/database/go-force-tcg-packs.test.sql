begin;
select plan(15);

-- Verify new TCG pack tables & RPCs exist
select has_table('public', 'go_force_packs', 'go_force_packs table exists');
select has_table('public', 'go_force_pack_cards', 'go_force_pack_cards table exists');
select has_table('public', 'go_force_pack_votes', 'go_force_pack_votes table exists');
select has_table('public', 'go_force_pack_lock_ins', 'go_force_pack_lock_ins table exists');

-- Seed eligible games for 2099
insert into public.go_force_annual_games (goty_year, title, eligibility_state, display_order)
values
  (2099, 'TCG Test Game 1', 'eligible', 1),
  (2099, 'TCG Test Game 2', 'eligible', 2),
  (2099, 'TCG Test Game 3', 'eligible', 3);

-- Admin creates an open-join session with 0 pre-rostered participants
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);

create temporary table tcg_ctx (
  session_id uuid,
  pack1_id uuid,
  game1_id uuid,
  game2_id uuid,
  game3_id uuid
);
grant all on pg_temp.tcg_ctx to authenticated;

insert into pg_temp.tcg_ctx (session_id)
select public.go_force_create_session(
  2099,
  '{}'::uuid[],
  array[2, 2, 2],
  array[2, 1, 1],
  true
);

-- Can start with 0 pre-rostered participants when self_join_enabled = true
select lives_ok(
  $$select public.go_force_start_session((select session_id from pg_temp.tcg_ctx))$$,
  'admin can start an open-join session with 0 initial participants'
);

-- Two players self-join live
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.go_force_self_join_session((select session_id from pg_temp.tcg_ctx))$$,
  'reader 1 can self-join live session'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select lives_ok(
  $$select public.go_force_self_join_session((select session_id from pg_temp.tcg_ctx))$$,
  'reader 2 can self-join live session'
);

-- Capture snapshotted game IDs & open Pack #1 as admin
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
update pg_temp.tcg_ctx
set game1_id = (select id from public.go_force_session_games where session_id = tcg_ctx.session_id and title_snapshot = 'TCG Test Game 1'),
    game2_id = (select id from public.go_force_session_games where session_id = tcg_ctx.session_id and title_snapshot = 'TCG Test Game 2'),
    game3_id = (select id from public.go_force_session_games where session_id = tcg_ctx.session_id and title_snapshot = 'TCG Test Game 3');

update pg_temp.tcg_ctx
set pack1_id = (
  public.go_force_open_pack(
    tcg_ctx.session_id,
    array[tcg_ctx.game1_id, tcg_ctx.game2_id]
  )->>'packId'
)::uuid;

-- Player 1 locks in Game 1 (pack stays open because Player 2 has not locked in)
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select is(
  (public.go_force_submit_pack_selection(
    (select pack1_id from pg_temp.tcg_ctx),
    array[(select game1_id from pg_temp.tcg_ctx)]
  )->>'autoClosed')::boolean,
  false,
  'pack remains open until all active participants lock in'
);

-- Strict open-pack privacy: Player 2 / Admin cannot see Player 1 open-pack votes
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select is(
  (select count(*)::integer from public.go_force_pack_votes where pack_id = (select pack1_id from pg_temp.tcg_ctx)),
  0,
  'facilitator cannot read open-pack votes before pack closes'
);

-- Player 1 can unlock before pack closes
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select lives_ok(
  $$select public.go_force_unlock_pack_selection((select pack1_id from pg_temp.tcg_ctx))$$,
  'active participant can unlock pack selection before close'
);
select is(
  (select count(*)::integer from public.go_force_pack_votes
   where pack_id = (select pack1_id from pg_temp.tcg_ctx)
     and participant_account_id = '10000000-0000-4000-8000-000000000001'),
  0,
  'unlock removes the participant votes before a pack can be closed'
);
select is(
  (select count(*)::integer from public.go_force_pack_lock_ins
   where pack_id = (select pack1_id from pg_temp.tcg_ctx)
     and participant_account_id = '10000000-0000-4000-8000-000000000001'),
  0,
  'unlock removes the participant lock-in'
);

-- Player 2 toggles Away, leaving Player 1 as the only active, unlocked player
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select is(
  (public.go_force_set_participant_active(
    (select session_id from pg_temp.tcg_ctx),
    '10000000-0000-4000-8000-000000000002'::uuid,
    false
  )->>'autoClosed')::boolean,
  false,
  'pack remains open when its only active participant unlocked'
);

-- The facilitator closes Pack #1 before Player 1 submits again
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select is(
  (public.go_force_close_pack((select pack1_id from pg_temp.tcg_ctx))->>'advancedCount')::integer,
  0,
  'facilitator close does not count votes from an unlocked submission'
);
select is(
  (select count(*)::integer from public.go_force_pack_votes where pack_id = (select pack1_id from pg_temp.tcg_ctx)),
  0,
  'closed pack has no stale votes from the unlocked submission'
);

select * from finish();
rollback;
