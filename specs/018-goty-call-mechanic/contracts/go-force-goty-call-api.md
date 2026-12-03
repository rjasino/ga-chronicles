# Interface Contracts: Go Force GOTY Call Mechanic

**Feature**: `018-goty-call-mechanic`  
**Date**: 2026-12-03

## 1. Supabase RPC Contracts (`supabase/migrations/0020_go-force-goty-call.sql`)

### 1.1 `go_force_submit_pack_selection(target_pack uuid, target_game_ids uuid[], target_goty_call_game_id uuid default null)`
- **Preconditions**:
  - `auth.uid()` is an Active participant (`active = true`) in the pack's session.
  - Pack is open (`closed_at is null`).
  - If `target_goty_call_game_id` is non-null:
    - Participant has `goty_call_used = false` (raises `GOTY_CALL_ALREADY_USED` if `true`).
    - `target_goty_call_game_id = any(target_game_ids)` (raises `GOTY_CALL_REQUIRES_GO_VOTE` if not).
    - `target_goty_call_game_id` belongs to `target_pack` (`go_force_pack_cards`).
- **Behavior**:
  - Persists `go` votes and lock-in as before.
  - If `target_goty_call_game_id` is non-null, upserts the caller's `pending` Call in `go_force_goty_calls` for `target_pack`.
  - If `target_goty_call_game_id` is null, deletes any existing `pending` Call for `(target_pack, auth.uid())`.
  - Evaluates pack auto-close if all Active participants are locked in.

### 1.2 `go_force_unlock_pack_selection(target_pack uuid)`
- **Behavior**:
  - Existing behavior (deletes lock-in while pack is open), **plus** deletes any `pending` Call in `go_force_goty_calls` for `(target_pack, auth.uid())` so an unsubmitted edit cannot accidentally fire on a manual/timer close.

### 1.3 `_go_force_close_pack_internal(target_pack uuid)`
- **Behavior**:
  - Existing pack close & card advancement (`go` votes >= 1).
  - Resolves all `pending` Calls in `target_pack` whose caller has a `go_force_pack_lock_ins` row for `target_pack`:
    - `count = 0`: no Call changes.
    - `count = 1`: sets `outcome = 'succeeded'`, `resolved_at = closed_at_value`; sets `goty_call_used = true` on `go_force_session_participants`; inserts `go_force_goty_endorsements` row.
    - `count >= 2`: sets `outcome = 'clashed'`, `resolved_at = closed_at_value`; leaves `goty_call_used = false`.
  - Returns `gotyCallOutcome` (`'none' | 'succeeded' | 'clashed'`) in the JSON result alongside existing fields.

### 1.4 `go_force_submit_final_ballot(target_session uuid, target_game uuid, target_remark text, target_goty_call_game_id uuid default null)`
- **Preconditions**:
  - Existing Final Ballot preconditions (`status = 'final_ballot'`, Active participant, `target_game` is a Round 3 finalist).
  - If `target_goty_call_game_id` is non-null:
    - Participant has `goty_call_used = false` (raises `GOTY_CALL_ALREADY_USED` if `true`).
    - `target_goty_call_game_id` is a valid Round 3 finalist in `target_session` (raises `GOTY_CALL_INVALID_TARGET` if not). Does **not** need to match `target_game`.
- **Behavior**:
  - Persists ordinary Final Ballot vote and remark.
  - Upserts or deletes `pending` Final Ballot Call in `go_force_goty_calls` (`is_final_ballot = true`).
  - Evaluates Final Ballot auto-close if all Active participants have submitted.

### 1.5 `_go_force_close_final_ballot_internal(target_session uuid)`
- **Behavior**:
  - Resolves all `pending` Final Ballot Calls (`is_final_ballot = true`) using the same `0 / 1 / >=2` rule.
  - Computes `ordinary_vote_totals`, `endorsement_totals`, and combined `final_vote_totals = ordinary + endorsement`.
  - Determines `winner_game_ids` from max `final_vote_totals` (all ties preserved as co-winners).
  - Persists `ordinary_vote_totals`, `endorsement_totals`, `final_vote_totals`, and `winner_game_ids` to `go_force_results`.

---

## 2. Server Action & Validation Contracts (`apps/web/src/features/go-force/`)

### 2.1 `schemas.ts`
- `parsePackVotesForm(formData)`: Accepts optional `gotyCallGameId` (UUID or empty string/null). Validates that if `gotyCallGameId` is present, it is included in `goGameIds`.
- `parseFinalBallotForm(formData)`: Accepts optional `gotyCallGameId` (UUID or empty string/null).

### 2.2 `game-actions.ts` & `ballot-actions.ts`
- `submitGoForcePackVotes`: Passes `target_goty_call_game_id: parsed.data.gotyCallGameId ?? null` to `go_force_submit_pack_selection`, then calls `publishGoForceSessionUpdate(sessionId)`.
- `submitGoForceFinalBallot`: Passes `target_goty_call_game_id: parsed.data.gotyCallGameId ?? null` to `go_force_submit_final_ballot`, then calls `publishGoForceSessionUpdate(sessionId)`.

### 2.3 `session-queries.ts` & `results-queries.ts`
- **Session View Additions**:
  - `participant.goty_call_used`
  - `viewerPendingCallGameId: string | null` (only for the signed-in caller while pack/ballot is open)
  - `endorsementCountsByGameId: Record<string, number>`
  - `packCallRevealsByPackId: Record<string, GotyCallReveal[]>` (only for closed packs; caller display name included per existing reveal policy)
  - `finalBallotCallReveals: GotyCallReveal[]` (only after Final Ballot closes)
- **Public Results View Additions**:
  - `ordinaryVoteTotals: Record<string, number>`
  - `endorsementTotals: Record<string, number>`
  - `finalVoteTotals: Record<string, number>` (combined)
  - `gotyCallHistory: GotyCallHistoryEntry[]` (pack/final-ballot, caller display name, target game title, outcome `'succeeded' | 'clashed'`, source round/pack)

---

## 3. UI & Realtime Contracts

- **Realtime**: Uses existing `publishGoForceSessionUpdate(sessionId)` after pack/ballot submit, unlock, and close; no new broadcast event types required.
- **Pack Voting (`TcgGameCard` / `TcgPackStage` / `PlayerSession`)**:
  - Displays the voter's GOTY Call token status (`1 Call Available` vs `Call Used`).
  - On each card where `Go` is toggled on (and token is unused), shows a `GOTY Call` toggle button (selecting one clears any other in the pack). Unchecking `Go` automatically clears the Call on that card.
  - On pack close, `TcgPackStage` renders a Call Reveal banner:
    - Solo success: *"GOTY Call Succeeded! [Caller] endorsed [Game] (+1 Final Bonus if it reaches the finale)."*
    - Clash: *"GOTY Call Clash! [Caller A] & [Caller B] clashed — all Calls canceled, tokens refunded."*
  - Surviving cards in Rounds 2, 3, and Final Ballot display a visible Endorsement badge (e.g., `★ 1 Endorsement`).
- **Final Ballot (`PlayerSession`)**:
  - Displays an optional **GOTY Call (Bonus Point)** selector for any finalist when the voter has an unused token, independent of their ordinary ballot choice.
- **Results (`ResultsPage`)**:
  - Finalist leaderboard displays **Ordinary Votes**, **GOTY Endorsements**, and **Combined Total** columns/badges.
  - Session history includes a **GOTY Call History** section listing all resolved Calls (both succeeded and clashed, including Endorsements on eliminated games).
