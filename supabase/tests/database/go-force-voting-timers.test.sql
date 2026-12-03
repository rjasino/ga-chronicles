begin;
select plan(25);

create function pg_temp.test_latest_selection(target_session uuid)
returns uuid language sql as $$
  select sel.id
  from public.go_force_selections sel
  join public.go_force_rounds r on r.id = sel.round_id
  where r.session_id = target_session
  order by r.round_number desc, sel.selection_order desc
  limit 1;
$$;

create function pg_temp.test_draw_next_selection(target_session uuid)
returns jsonb language plpgsql as $$
declare
  active_round public.go_force_rounds%rowtype;
  candidate_game uuid;
begin
  select * into active_round
  from public.go_force_rounds
  where session_id = target_session and status = 'active'
  order by round_number desc limit 1;

  select sg.id into candidate_game
  from public.go_force_session_games sg
  where sg.session_id = target_session
    and (
      active_round.round_number = 1
      or exists (
        select 1
        from public.go_force_selections prior_sel
        join public.go_force_rounds prior_round on prior_round.id = prior_sel.round_id
        where prior_round.session_id = target_session
          and prior_round.round_number = active_round.round_number - 1
          and prior_sel.session_game_id = sg.id
          and prior_sel.advancement_outcome = 'advanced'
      )
    )
    and not exists (
      select 1 from public.go_force_selections sel
      where sel.round_id = active_round.id and sel.session_game_id = sg.id
    )
  order by sg.display_order
  limit 1;

  return public.go_force_commit_selection(target_session, candidate_game);
end;
$$;

insert into public.go_force_annual_games (
  id, goty_year, title, developer, publisher, genre, cover_art_url, eligibility_state, display_order
) values (
  '51000000-0000-4000-8000-000000000091',
  2031,
  'Timer Fixture Game',
  'Fixture Studio',
  'Fixture Publisher',
  'Action',
  'https://example.test/timer-cover.webp',
  'eligible',
  1
);

insert into public.go_force_sessions (id, goty_year, game_master_id, status)
values ('40000000-0000-4000-8000-000000000091', 2031, '10000000-0000-4000-8000-000000000004', 'ready');
insert into public.go_force_session_participants (session_id, account_id, display_name_snapshot, roster_order)
values ('40000000-0000-4000-8000-000000000091', '10000000-0000-4000-8000-000000000001', 'Local Reader', 1);

select is((select round_voting_seconds from public.go_force_page_settings where id = true), 60, 'round vote timer defaults to sixty seconds');
select is((select round_voting_timed from public.go_force_page_settings where id = true), false, 'round voting timers are disabled by default');
select is((select final_ballot_seconds from public.go_force_page_settings where id = true), 60, 'final ballot timer defaults to sixty seconds');
select is((select final_ballot_timed from public.go_force_page_settings where id = true), false, 'final ballot timers are disabled by default');
select is((select minimum_round_three_go_voters from public.go_force_page_settings where id = true), 1, 'the minimum Round 3 Go-voter quorum defaults to one');
update public.go_force_page_settings
set round_voting_timed = true, round_voting_seconds = 30, final_ballot_timed = true, final_ballot_seconds = 45
where id = true;

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select public.go_force_start_session('40000000-0000-4000-8000-000000000091');
select is(
  (select developer_snapshot || '|' || publisher_snapshot || '|' || genre_snapshot || '|' || cover_art_url_snapshot
   from public.go_force_session_games where session_id = '40000000-0000-4000-8000-000000000091'),
  'Fixture Studio|Fixture Publisher|Action|https://example.test/timer-cover.webp',
  'starting a session snapshots optional game details and cover art'
);
reset role;
update public.go_force_annual_games
set developer = 'Updated Studio', cover_art_url = 'https://example.test/updated-cover.webp'
where id = '51000000-0000-4000-8000-000000000091';
select is(
  (select developer_snapshot || '|' || cover_art_url_snapshot
   from public.go_force_session_games where session_id = '40000000-0000-4000-8000-000000000091'),
  'Fixture Studio|https://example.test/timer-cover.webp',
  'later annual-game edits do not change a started session snapshot'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);

select pg_temp.test_draw_next_selection('40000000-0000-4000-8000-000000000091');
select ok(
  (select voting_deadline_at between clock_timestamp() and clock_timestamp() + interval '30 seconds'
   from public.go_force_selections sel
   join public.go_force_rounds r on r.id = sel.round_id
   where r.session_id = '40000000-0000-4000-8000-000000000091'),
  'drawing a game starts its round-vote deadline'
);
select throws_ok(
  $$select public.go_force_expire_selection(pg_temp.test_latest_selection('40000000-0000-4000-8000-000000000091'))$$,
  'P0001',
  'TIMER_NOT_EXPIRED',
  'a client countdown cannot close a vote before the database deadline'
);

reset role;
update public.go_force_selections
set voting_deadline_at = clock_timestamp() - interval '1 second'
where id = pg_temp.test_latest_selection('40000000-0000-4000-8000-000000000091');
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.go_force_submit_game_vote(pg_temp.test_latest_selection('40000000-0000-4000-8000-000000000091'), 'go')$$,
  'P0001',
  'VOTING_CLOSED',
  'the database rejects a game vote after its deadline'
);
select lives_ok(
  $$select public.go_force_expire_selection(pg_temp.test_latest_selection('40000000-0000-4000-8000-000000000091'))$$,
  'a rostered participant can close an expired round vote'
);
select is(
  (select choice from public.go_force_game_votes
   where selection_id = pg_temp.test_latest_selection('40000000-0000-4000-8000-000000000091')),
  'abstain',
  'an expired missing round vote is recorded as an abstention'
);

reset role;
insert into public.go_force_sessions (
  id, goty_year, game_master_id, status
) values (
  '40000000-0000-4000-8000-000000000092',
  2032,
  '10000000-0000-4000-8000-000000000004',
  'final_ballot'
);
insert into public.go_force_session_participants (session_id, account_id, display_name_snapshot, roster_order)
values ('40000000-0000-4000-8000-000000000092', '10000000-0000-4000-8000-000000000001', 'Local Reader', 1);
insert into public.go_force_session_games (
  id, session_id, annual_game_id, title_snapshot, source_year, display_order
) values (
  '60000000-0000-4000-8000-000000000092',
  '40000000-0000-4000-8000-000000000092',
  '51000000-0000-4000-8000-000000000091',
  'Timer Fixture Game',
  2032,
  1
);
insert into public.go_force_rounds (id, session_id, round_number, status, go_limit)
values
  ('70000000-0000-4000-8000-000000000091', '40000000-0000-4000-8000-000000000092', 1, 'complete', 3),
  ('70000000-0000-4000-8000-000000000092', '40000000-0000-4000-8000-000000000092', 2, 'complete', 2),
  ('70000000-0000-4000-8000-000000000093', '40000000-0000-4000-8000-000000000092', 3, 'complete', 1);
insert into public.go_force_selections (
  id, round_id, session_game_id, selection_order, voting_closed_at, advancement_outcome
) values (
  '80000000-0000-4000-8000-000000000092',
  '70000000-0000-4000-8000-000000000093',
  '60000000-0000-4000-8000-000000000092',
  1,
  clock_timestamp(),
  'advanced'
);

select ok(
  (select final_ballot_deadline_at between clock_timestamp() and clock_timestamp() + interval '45 seconds'
   from public.go_force_sessions where id = '40000000-0000-4000-8000-000000000092'),
  'entering the final ballot starts its separate deadline'
);
update public.go_force_sessions
set final_ballot_deadline_at = null
where id = '40000000-0000-4000-8000-000000000092';
update public.go_force_sessions as session_row
set final_ballot_deadline_at = clock_timestamp() + make_interval(secs => settings.final_ballot_seconds)
from public.go_force_page_settings as settings
where settings.id = true
  and session_row.id = '40000000-0000-4000-8000-000000000092'
  and session_row.status = 'final_ballot'
  and session_row.final_ballot_deadline_at is null;
select ok(
  (select final_ballot_deadline_at between clock_timestamp() and clock_timestamp() + interval '45 seconds'
   from public.go_force_sessions where id = '40000000-0000-4000-8000-000000000092'),
  'the migration-style final ballot deadline backfill reads the settings row'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.go_force_expire_final_ballot('40000000-0000-4000-8000-000000000092')$$,
  'P0001',
  'TIMER_NOT_EXPIRED',
  'a final-ballot countdown cannot close before its database deadline'
);
reset role;
update public.go_force_sessions
set final_ballot_deadline_at = clock_timestamp() - interval '1 second'
where id = '40000000-0000-4000-8000-000000000092';
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.go_force_submit_final_ballot(
    '40000000-0000-4000-8000-000000000092',
    '60000000-0000-4000-8000-000000000092',
    null
  )$$,
  'P0001',
  'BALLOT_NOT_OPEN',
  'the database rejects a final ballot after its deadline'
);
select throws_ok(
  $$select public.go_force_expire_final_ballot('40000000-0000-4000-8000-000000000092')$$,
  'P0001',
  'NO_BALLOTS_SUBMITTED',
  'expiring a final ballot with zero submitted votes rejects with NO_BALLOTS_SUBMITTED'
);
select is(
  (select status from public.go_force_sessions where id = '40000000-0000-4000-8000-000000000092'),
  'final_ballot',
  'a zero-ballot timeout leaves the session in final_ballot rather than publishing'
);

reset role;
update public.go_force_page_settings set round_voting_timed = false where id = true;
insert into public.go_force_sessions (id, goty_year, game_master_id, status)
values ('40000000-0000-4000-8000-000000000093', 2033, '10000000-0000-4000-8000-000000000004', 'live');
insert into public.go_force_session_participants (session_id, account_id, display_name_snapshot, roster_order)
values ('40000000-0000-4000-8000-000000000093', '10000000-0000-4000-8000-000000000001', 'Local Reader', 1);
insert into public.go_force_session_games (id, session_id, title_snapshot, source_year, display_order)
values ('60000000-0000-4000-8000-000000000093', '40000000-0000-4000-8000-000000000093', 'Manual Timer Game', 2033, 1);
insert into public.go_force_rounds (id, session_id, round_number, status, go_limit)
values ('70000000-0000-4000-8000-000000000094', '40000000-0000-4000-8000-000000000093', 1, 'active', 3);
insert into public.go_force_selections (id, round_id, session_game_id, selection_order)
values (
  '80000000-0000-4000-8000-000000000093',
  '70000000-0000-4000-8000-000000000094',
  '60000000-0000-4000-8000-000000000093',
  1
);
select is(
  (select voting_deadline_at from public.go_force_selections where id = '80000000-0000-4000-8000-000000000093'),
  null,
  'manual round voting does not assign a deadline'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.go_force_expire_selection('80000000-0000-4000-8000-000000000093')$$,
  'P0001',
  'TIMER_NOT_EXPIRED',
  'a participant cannot expire a ballot in manual mode'
);
select throws_ok(
  $$select public.go_force_close_selection('80000000-0000-4000-8000-000000000093')$$,
  'P0001',
  'NOT_AUTHORIZED',
  'participants cannot close a ballot early in manual mode'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select lives_ok(
  $$select public.go_force_close_selection('80000000-0000-4000-8000-000000000093')$$,
  'the facilitator can manually close a round vote'
);

reset role;
update public.go_force_page_settings set final_ballot_timed = false where id = true;
insert into public.go_force_sessions (id, goty_year, game_master_id, status)
values ('40000000-0000-4000-8000-000000000094', 2034, '10000000-0000-4000-8000-000000000004', 'final_ballot');
insert into public.go_force_session_participants (session_id, account_id, display_name_snapshot, roster_order)
values ('40000000-0000-4000-8000-000000000094', '10000000-0000-4000-8000-000000000001', 'Local Reader', 1);
select is(
  (select final_ballot_deadline_at from public.go_force_sessions where id = '40000000-0000-4000-8000-000000000094'),
  null,
  'manual final-ballot mode does not assign a deadline'
);
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select public.go_force_expire_final_ballot('40000000-0000-4000-8000-000000000094')$$,
  'P0001',
  'TIMER_NOT_EXPIRED',
  'a participant cannot expire the final ballot in manual mode'
);
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select throws_ok(
  $$select public.go_force_close_final_ballot('40000000-0000-4000-8000-000000000094')$$,
  'P0001',
  'NO_BALLOTS_SUBMITTED',
  'the facilitator cannot close a final ballot with zero submitted ballots'
);

select * from finish();
rollback;
