-- Persist Go Force annual-game release dates, platforms, and YouTube trailer
-- URLs, and capture them in immutable session-game snapshots.

alter table public.go_force_annual_games
  add column release_date date,
  add column platforms text[] check (
    platforms is null
    or (cardinality(platforms) >= 1 and not ('' = any(platforms)))
  ),
  add column youtube_video_trailer text check (
    youtube_video_trailer is null
    or (length(youtube_video_trailer) <= 2048 and youtube_video_trailer ~* '^https?://')
  );

alter table public.go_force_session_games
  add column release_date_snapshot date,
  add column platforms_snapshot text[],
  add column youtube_video_trailer_snapshot text;

create or replace function public.go_force_snapshot_game_details()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.annual_game_id is not null then
    select
      ag.developer,
      ag.publisher,
      ag.genre,
      ag.cover_art_url,
      ag.release_date,
      ag.platforms,
      ag.youtube_video_trailer
    into
      new.developer_snapshot,
      new.publisher_snapshot,
      new.genre_snapshot,
      new.cover_art_url_snapshot,
      new.release_date_snapshot,
      new.platforms_snapshot,
      new.youtube_video_trailer_snapshot
    from public.go_force_annual_games ag
    where ag.id = new.annual_game_id;
  end if;
  return new;
end;
$$;
