# Interface Contracts: Go Force v2 TCG Pack Selection

**Feature**: `017-go-force-tcg-packs`  
**Date**: 2026-12-02

## 1. Database RPC Contracts (`supabase/migrations/0019_go-force-tcg-packs.sql`)

All state mutations remain encapsulated in `SECURITY DEFINER` Postgres functions (`SET search_path = ''`) validated by `auth.uid()` and session state locks (`FOR UPDATE`), returning JSON payloads and followed by server-action `publishGoForceSessionUpdate(sessionId)`.

| RPC | Caller | Input Parameters | Behavior & Output |
|---|---|---|---|
| `go_force_create_session` | `admin` | `target_goty_year`, `target_participant_ids uuid[]` (0..64), `pack_sizes integer[]` (len 3, optional), `go_limits integer[]` (len 3, optional), `self_join_enabled boolean` (optional) | Creates session (`session_mode = 'packs'`), pre-populates Round 1–3 config (`pack_size`, `go_limit`), snapshots initial participants (`0..64`). Returns `session_id uuid`. |
| `go_force_self_join_session` | Authenticated user | `target_session uuid` | Requires `session.status in ('ready', 'live', 'final_ballot')` and `session.self_join_enabled = true`, active account, `< 64` roster cap. Inserts participant (`active = true`) or reactivates existing row if already on roster. Returns participant summary. |
| `go_force_set_self_join` | Facilitator (`admin` or GM) | `target_session uuid`, `enabled boolean` | Toggles `self_join_enabled` while session is `ready`, `live`, or `final_ballot`. |
| `go_force_set_participant_active` | Self (`auth.uid() = target_account`) or Facilitator | `target_session uuid`, `target_account uuid`, `is_active boolean` | Updates `active`. If `is_active = false` during open pack or open `final_ballot`, checks and performs auto-close if all remaining Active participants are locked/submitted. |
| `go_force_open_pack` | Facilitator | `target_session uuid`, `shuffled_card_game_ids uuid[]` | Validates `live` session, active round, no open pack, and that `shuffled_card_game_ids` has no duplicates and matches up to `round.pack_size` undrawn eligible games in the active round's pool. Creates `go_force_packs` + `go_force_pack_cards`. Returns `{ packId, packNumber, cards }`. |
| `go_force_submit_pack_selection` | Active participant | `target_pack uuid`, `selected_game_ids uuid[]` | Validates pack open (`closed_at is null` & before deadline), caller `active = true`, `selected_game_ids` belong to `target_pack`, and `earlier_round_go + cardinality(selected_game_ids) <= round.go_limit`. Replaces caller's pack votes, upserts lock-in, and auto-closes pack if `locked_active >= total_active`. Returns `{ packId, lockedIn: true, autoClosed, roundOutcome }`. |
| `go_force_unlock_pack_selection` | Active participant | `target_pack uuid` | Deletes caller's `go_force_pack_lock_ins` row while pack is still open (`closed_at is null` and before deadline) so they can edit picks. |
| `go_force_close_pack` | Facilitator (or Active participant after deadline) | `target_pack uuid` | Sets `closed_at`, computes `advancement_outcome` per card (`go >= 1`), and transitions round/session if pool exhausted. Returns `{ packId, closed: true, advancedCount, sessionStatus, nextRound }`. |
| `go_force_expire_pack` | Authenticated session viewer | `target_pack uuid` | Idempotent timeout closure when `clock_timestamp() >= voting_deadline_at`. |
| `go_force_submit_final_ballot` | Active participant | `target_session uuid`, `target_game uuid`, `target_remark text` | Records finalist vote; auto-closes final ballot if all Active participants have submitted (`>= 1` vote). |
| `go_force_close_final_ballot` | Facilitator (or Active participant after deadline) | `target_session uuid` | Requires `>= 1` submitted finalist vote (raises `NO_BALLOTS_SUBMITTED` if 0); completes session (`status = 'complete'`) without 80% threshold check and writes `go_force_results`. |

---

## 2. Server Action Contracts (`apps/web/src/features/go-force/`)

- **Admin Settings (`admin-actions.ts`)**:
  - `updateGoForcePageSettings`: Validates and saves `page_visible`, `round_1_pack_size`..`round_3_pack_size`, `round_1_go_limit`..`round_3_go_limit`, `default_self_join_enabled`, `round_voting_timed`, `round_voting_seconds`, `final_ballot_timed`, `final_ballot_seconds`, `minimum_round_three_go_voters`.
- **Session & Roster (`session-actions.ts`)**:
  - `createGoForceSession`: Accepts optional per-session `packSizes` (`[r1, r2, r3]`), `goLimits` (`[r1, r2, r3]`), `selfJoinEnabled`, and optional initial `participantIds` (`0..64`).
  - `selfJoinGoForceSession`: Calls `go_force_self_join_session` + broadcasts update + redirects/refreshes session view.
  - `toggleGoForceSelfJoin`: Calls `go_force_set_self_join` + broadcasts update.
  - `toggleGoForceParticipantActive`: Calls `go_force_set_participant_active` + broadcasts update (handles auto-close seamlessly).
- **Pack Gameplay (`game-actions.ts`)**:
  - `openGoForcePack(sessionId)`: Server loads remaining undrawn games in the active round, performs server-side CSPRNG Fisher-Yates shuffle (`node:crypto` `randomInt`), slices `min(packSize, remaining.length)`, calls `go_force_open_pack`, broadcasts session update, and returns drawn pack metadata.
  - `submitGoForcePackVotes(packId, selectedGameIds)`: Calls `go_force_submit_pack_selection` + broadcasts session update.
  - `unlockGoForcePackVotes(packId)`: Calls `go_force_unlock_pack_selection` + broadcasts session update.
  - `closeGoForcePack(packId)` / `expireGoForcePack(packId)`: Calls `go_force_close_pack` / `go_force_expire_pack` + broadcasts session update.

---

## 3. Privacy, Spectator Read & Realtime Contracts

1. **Realtime Broadcast (`realtime-broadcast.ts` & `realtime.ts`)**:
   - Topic: `go-force:session:<sessionId>` (`private: true`).
   - Payload: `{ sessionId }` only (no vote or card payloads in broadcast messages).
   - `realtime.messages` RLS allows any authenticated user when the target session is in `('ready', 'live', 'final_ballot', 'complete', 'stopped_no_finalists', 'incomplete_vote_threshold')`.
2. **Open-Pack Vote Privacy (`session-queries.ts` & RLS)**:
   - While `pack.closed_at is null`:
     - Only the caller's own `selectedGameIds` and `lockedIn` status are returned to their player screen.
     - Facilitator and spectators receive ONLY `lockedActiveCount` and `activeParticipantCount` (never individual voter choices).
   - After `pack.closed_at is not null`:
     - Each card exposes `advancementOutcome` (`'advanced' | 'eliminated'`), `goCount`, and the list of champion display names (`goVoters`).
3. **Standalone Spectator View (`/go-force/session/[sessionId]`)**:
   - Any signed-in user may load `/go-force/session/[sessionId]`:
     - **On roster & Active**: sees TCG pack voting grid, `Go` budget tracker, Active/Away toggle, and Lock In / Edit controls.
     - **On roster & Away**: sees live pack stream/spectator view + prominent **Return to Active** button.
     - **Not on roster**: sees live pack stream/spectator view + **Join as Voter** button (when `self_join_enabled = true`).

---

## 4. UI Component Contracts (`apps/web/src/components/go-force/`)

- **`TcgPackStage`**:
  - Renders sealed pack header (`Pack X of Y · N cards left in deck`), ~1.5s pack-rip & staggered 3D card-flip animation (respecting `prefers-reduced-motion`), and optional **Flip 1-by-1** presenter toggle for Rounds 2 & 3 on facilitator screen.
- **`TcgGameCard` & `GameInspectModal`**:
  - Card face: `3:4` Cover Art (or monogram), Title, primary Genre pill, Release Date, Developer, champion/outcome badge on close, `Go` toggle state (when active voter), and **Inspect / Trailer** button.
  - Inspect Modal: Full genres, Publisher, Platforms, exact Release Date, and safe external YouTube trailer link.
- **`PackSoundCues`**:
  - Muteable Web Audio chime generator (`localStorage` preference) playing subtle non-intrusive chimes on `pack_opened` and `pack_closed` state transitions.
- **`ResultsPage` (Pack-by-Pack + Legacy)**:
  - When `session.session_mode === 'packs'`, renders GOTY Winner(s), Final Ballot tally & remarks, and collapsible/grouped Round 1–3 **Pack History** (each pack with drawn cards, champions, and outcomes).
  - When `session.session_mode === 'selections'`, preserves existing selection-based results rendering.
