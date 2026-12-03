grant select on table public.go_force_goty_calls, public.go_force_goty_endorsements
  to anon, authenticated;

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

  delete from public.go_force_pack_votes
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
