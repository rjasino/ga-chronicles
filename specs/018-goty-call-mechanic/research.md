# Research & Design Decisions: Go Force GOTY Call Mechanic

**Feature**: `018-goty-call-mechanic`  
**Date**: 2026-12-03

## 1. Data Modeling for Tokens, Calls, and Endorsements

### Decision
1. Add `goty_call_used boolean not null default false` to `go_force_session_participants` to track each voter's single-use token per session.
2. Add a dedicated `go_force_goty_calls` table covering both pack Calls (`pack_id` set, `is_final_ballot = false`) and Final Ballot Calls (`pack_id` null, `is_final_ballot = true`), with `outcome` (`'pending' | 'succeeded' | 'clashed'`).
3. Add a dedicated `go_force_goty_endorsements` table (or query succeeded Calls directly) — **Decision: use `go_force_goty_endorsements`** populated atomically on Call success, referencing `(session_id, session_game_id, source_call_id, source_round_number, source_pack_id)` so Endorsement counts per game are fast to query, immutable once awarded, and cleanly linked to their source round/pack.

### Rationale
- Storing `goty_call_used` on `go_force_session_participants` guarantees every joined voter (whether pre-added or self-joined mid-session) automatically starts with an unused token (`false`) and allows atomic `FOR UPDATE` checks during close.
- A single `go_force_goty_calls` table with a `CHECK ((pack_id is not null and is_final_ballot = false) or (pack_id is null and is_final_ballot = true))` and partial unique indexes (`(pack_id, caller_account_id)` for pack Calls and `(session_id, caller_account_id) where is_final_ballot` for Final Ballot Calls) enforces "at most one Call per voter per open pack/ballot" at the database level.
- Materializing `go_force_goty_endorsements` on close avoids re-aggregating historical Call rows on every live poll and keeps `results-queries.ts` simple.

### Alternatives Considered
- **Embedding `goty_call` as a column on `go_force_pack_lock_ins` and `go_force_final_ballot_votes`**: Rejected because `go_force_pack_lock_ins` is deleted on unlock, and mixing pack lock-ins with Final Ballot votes makes unified reveal history queries awkward.

---

## 2. Secrecy & Row Level Security (RLS) Before Close

### Decision
Enforce Call secrecy in PostgreSQL RLS on `go_force_goty_calls`:
- **SELECT**: A user can read a row if `caller_account_id = auth.uid()` **OR** the owning pack is closed (`pack_id is not null and public.go_force_pack_is_closed(pack_id)`) **OR** the session's Final Ballot is closed (`is_final_ballot and exists (select 1 from public.go_force_sessions s where s.id = session_id and s.status in ('complete', 'stopped_no_finalists', 'incomplete_vote_threshold'))`), subject to `go_force_can_view_live_session(session_id)`.
- **INSERT / UPDATE / DELETE**: Restricted to `SECURITY DEFINER` RPCs (`go_force_submit_pack_selection`, `go_force_unlock_pack_selection`, `go_force_submit_final_ballot`) so clients cannot bypass `Go`-vote coupling, token checks, or Active-status checks.

### Rationale
In a live multiplayer game, a curious player inspecting network payloads or Supabase client responses must not see whether another player has placed a Call until the pack or Final Ballot closes. Enforcing this in RLS guarantees secrecy even outside the Next.js UI.

### Alternatives Considered
- **Filtering in `session-queries.ts` only**: Rejected because direct Supabase queries or Realtime subscriptions could leak pending Calls if RLS allowed reading them.

---

## 3. Coupling Pack Calls to `Go` Votes and Unlocking

### Decision
Extend `go_force_submit_pack_selection(target_pack uuid, target_game_ids uuid[], target_goty_call_game_id uuid default null)` and `go_force_unlock_pack_selection(target_pack uuid)`:
- In `go_force_submit_pack_selection`:
  - If `target_goty_call_game_id` is non-null:
    1. Verify participant is `active = true` and `goty_call_used = false`.
    2. Verify `target_goty_call_game_id` is in `target_game_ids` (i.e., the voter is voting `Go` on that card in this pack).
    3. Upsert the voter's pending Call in `go_force_goty_calls` for `(target_pack, auth.uid())`.
  - If `target_goty_call_game_id` is null:
    - Delete any existing pending Call for `(target_pack, auth.uid())` (withdrawal).
- In `go_force_unlock_pack_selection`:
  - Keep existing behavior (deletes lock-in so auto-close does not fire while editing), and delete or keep? Wait: in `017`, `go_force_unlock_pack_selection` deletes `go_force_pack_lock_ins` and `go_force_pack_votes`? Let's check what `0019` does on unlock, and ensure if a voter unlocks and re-locks without a Call (or removes `Go`), the pending Call is cleared. Specifically, clearing the pending Call on unlock (or keeping it in client draft state until re-lock) ensures an unlocked/unsubmitted Call is never accidentally counted if the GM closes the pack while the voter is editing!

### Rationale
Spec FR-002 and FR-006 state: "A Call is submitted as part of the same lock-in as the player's pack choices... and can be edited or withdrawn while that pack is open" and "removing a `Go` vote from a Called card MUST automatically clear the Call on that card." Deleting the pending Call on unlock (while pre-filling the UI draft if they just clicked Edit) or updating it on lock-in guarantees consistency between `Go` votes and the Call.

---

## 4. Active / Away Inclusion at Pack Close

### Decision
In `_go_force_close_pack_internal(target_pack uuid)`:
- Evaluate all pending `go_force_goty_calls` for `target_pack` whose caller has a `go_force_pack_lock_ins` row for `target_pack` (i.e., their pack submission is included in this close).
- Note: When a voter goes Away in `017`, their existing `go_force_pack_lock_ins` (if they already locked in before going Away) remains, and if they had not locked in, they have no lock-in and no pending Call. Thus filtering by `exists (select 1 from go_force_pack_lock_ins l where l.pack_id = target_pack and l.participant_account_id = c.caller_account_id)` matches the exact Active/Away inclusion rule in `spec.md` FR-008!
- Count included pending Calls (`call_count`):
  - `0`: nothing to update.
  - `1`: update that Call's `outcome = 'succeeded'`, `resolved_at = closed_at_value`; set `goty_call_used = true` on `go_force_session_participants`; insert 1 row into `go_force_goty_endorsements`.
  - `>= 2`: update all included Calls' `outcome = 'clashed'`, `resolved_at = closed_at_value`; leave `goty_call_used = false` and insert no Endorsements.

---

## 5. Final Ballot Tally & `go_force_results` Compatibility

### Decision
In `_go_force_close_final_ballot_internal(target_session uuid)`:
1. First resolve all pending `go_force_goty_calls` for `target_session` where `is_final_ballot = true` (same 0 / 1 / 2+ rule; if 1 succeeds, spend token and insert Final Ballot `go_force_goty_endorsements` row).
2. Compute per-finalist counts:
   - `ordinary_tally`: count of `go_force_final_ballot_votes` per finalist.
   - `endorsement_tally`: count of `go_force_goty_endorsements` per finalist (including earlier rounds and any Final Ballot Endorsement).
   - `combined_tally`: `ordinary + endorsements` for every finalist with at least 1 ordinary vote or 1 Endorsement.
3. Determine `winner_ids` from the maximum `combined_tally` (preserving all ties as co-winners).
4. Store `final_vote_totals = combined_tally` in `go_force_results` (preserving existing column contract) and add `ordinary_vote_totals jsonb not null default '{}'::jsonb` and `endorsement_totals jsonb not null default '{}'::jsonb` to `go_force_results`.

### Rationale
- Keeping `final_vote_totals` as the combined total preserves compatibility with any existing queries/lists that read `winner_game_ids` and `final_vote_totals`.
- Adding `ordinary_vote_totals` and `endorsement_totals` (defaulting to `'{}'::jsonb` for legacy sessions) lets `results-queries.ts` and `ResultsPage` render the exact breakdown required by FR-015 without ambiguity.
