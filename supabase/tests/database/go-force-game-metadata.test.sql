begin;
select plan(8);

select has_column('public', 'go_force_annual_games', 'release_date', 'annual games have release_date column');
select has_column('public', 'go_force_annual_games', 'platforms', 'annual games have platforms column');
select has_column('public', 'go_force_annual_games', 'youtube_video_trailer', 'annual games have youtube_video_trailer column');

select has_column('public', 'go_force_session_games', 'release_date_snapshot', 'session games have release_date_snapshot column');
select has_column('public', 'go_force_session_games', 'platforms_snapshot', 'session games have platforms_snapshot column');
select has_column('public', 'go_force_session_games', 'youtube_video_trailer_snapshot', 'session games have youtube_video_trailer_snapshot column');

insert into public.go_force_annual_games (
  id,
  goty_year,
  title,
  developer,
  publisher,
  genre,
  platforms,
  release_date,
  cover_art_url,
  youtube_video_trailer,
  eligibility_state,
  display_order
)
values
  (
    '52000000-0000-4000-8000-000000000001',
    2031,
    'Metadata Rich Game',
    'Studio One',
    'Publisher One',
    'Action, RPG',
    array['PlayStation 5', 'PC'],
    '2031-10-15',
    'https://example.com/cover.jpg',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'eligible',
    0
  ),
  (
    '52000000-0000-4000-8000-000000000002',
    2031,
    'Manual Minimal Game',
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    'eligible',
    1
  );

insert into public.go_force_sessions (id, goty_year, game_master_id, status)
values ('42000000-0000-4000-8000-000000000001', 2031, '10000000-0000-4000-8000-000000000004', 'ready');
insert into public.go_force_session_participants (session_id, account_id, display_name_snapshot, roster_order)
values ('42000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Local Reader', 1);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select public.go_force_start_session('42000000-0000-4000-8000-000000000001');

reset role;

select is(
  (
    select row(
      sg.release_date_snapshot,
      sg.platforms_snapshot,
      sg.youtube_video_trailer_snapshot,
      sg.cover_art_url_snapshot
    )::text
    from public.go_force_session_games sg
    where sg.session_id = '42000000-0000-4000-8000-000000000001'
      and sg.annual_game_id = '52000000-0000-4000-8000-000000000001'
  ),
  row(
    '2031-10-15'::date,
    array['PlayStation 5', 'PC']::text[],
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ'::text,
    'https://example.com/cover.jpg'::text
  )::text,
  'starting a session snapshots release_date, platforms, youtube_video_trailer, and cover_art_url'
);

update public.go_force_annual_games
set
  release_date = '2031-12-01',
  platforms = array['Xbox Series X|S'],
  youtube_video_trailer = 'https://youtu.be/updated123',
  cover_art_url = 'https://example.com/updated.jpg'
where id = '52000000-0000-4000-8000-000000000001';

select is(
  (
    select row(
      sg.release_date_snapshot,
      sg.platforms_snapshot,
      sg.youtube_video_trailer_snapshot,
      sg.cover_art_url_snapshot
    )::text
    from public.go_force_session_games sg
    where sg.session_id = '42000000-0000-4000-8000-000000000001'
      and sg.annual_game_id = '52000000-0000-4000-8000-000000000001'
  ),
  row(
    '2031-10-15'::date,
    array['PlayStation 5', 'PC']::text[],
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ'::text,
    'https://example.com/cover.jpg'::text
  )::text,
  'updating annual-game metadata after session start does not alter the session snapshot'
);

select * from finish();
rollback;
