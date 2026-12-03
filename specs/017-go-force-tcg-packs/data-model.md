# Data Model: Go Force v2 TCG Pack Selection

**Feature**: `017-go-force-tcg-packs`  
**Date**: 2026-12-02

## 1. Entity Overview

```text
go_force_page_settings (singleton defaults)
   │ copies defaults (or overrides) on session create
   ▼
go_force_sessions (session_mode = 'packs', self_join_enabled)
   ├──▶ go_force_session_participants (active = Active/Away, self-join or GM-added)
   ├──▶ go_force_session_games (immutable game + metadata snapshot)
   ├──▶ go_force_rounds (round_number 1..3, pack_size, go_limit, status)
   │       └──▶ go_force_packs (pack_number, opened_at, voting_deadline_at, closed_at)
   │               ├──▶ go_force_pack_cards (card_order, session_game_id, advancement_outcome)
   │               ├──▶ go_force_pack_votes (pack_card_id, participant_account_id, choice = 'go')
   │               └──▶ go_force_pack_lock_ins (pack_id, participant_account_id, locked_at)
   ├──▶ go_force_final_ballot_votes (participant_account_id, finalist_game_id, remark)
   └──▶ go_force_results (winner_game_ids, final_vote_totals, results_visible)
```

*(Legacy sessions retain `session_mode = 'selections'` and continue reading `go_force_selections` and `go_force_game_votes`.)*

---

## 2. Schema Changes & Table Definitions

### 2.1 `go_force_page_settings` (Updated)

| Field | Type & Constraints | Default | Notes |
|---|---|---|---|
| `round_1_pack_size` | `integer not null check (between 1 and 100)` | `10` | Default Round 1 cards per pack |
| `round_2_pack_size` | `integer not null check (between 1 and 100)` | `5` | Default Round 2 cards per pack |
| `round_3_pack_size` | `integer not null check (between 1 and 100)` | `2` | Default Round 3 cards per pack |
| `round_1_go_limit` | `integer not null check (between 1 and 20)` | `3` | Default Round 1 `go` votes per player |
| `round_2_go_limit` | `integer not null check (between 1 and 20)` | `2` | Default Round 2 `go` votes per player |
| `round_3_go_limit` | `integer not null check (between 1 and 20)` | `1` | Default Round 3 `go` votes per player |
| `default_self_join_enabled` | `boolean not null` | `true` | Initial open self-join state for new sessions |
| `round_voting_timed` | `boolean not null` | `false` | Updated default: manual/auto-close unless timed enabled |
| `round_voting_seconds` | `integer not null check (between 5 and 600)` | `60` | Default pack timer duration when timed mode enabled |
| `final_ballot_timed` | `boolean not null` | `false` | Updated default: manual/auto-close unless timed enabled |
| `final_ballot_seconds` | `integer not null check (between 5 and 600)` | `60` | Default final ballot duration when timed mode enabled |
| `minimum_round_three_go_voters` | `integer not null check (between 1 and 64)` | `1` | Minimum **Active** players using Round 3 `go` |
| `wheel_fallback_enabled` | *(dropped or deprecated)* | — | Removed along with Wheel of Names integration |

### 2.2 `go_force_sessions` (Updated)

| Field | Type & Constraints | Default | Notes |
|---|---|---|---|
| `session_mode` | `text not null check (in ('selections', 'packs'))` | `'packs'` | Legacy sessions remain `'selections'`; all new sessions use `'packs'` |
| `self_join_enabled` | `boolean not null` | `true` | Toggleable in `ready`, `live`, and `final_ballot` by facilitator |
| `wheel_fallback_enabled` | *(dropped)* | — | Removed |

### 2.3 `go_force_rounds` (Updated)

- Drop `constraint go_force_rounds_go_limit_matches_number`.
- Update `go_limit` check to `integer not null check (go_limit between 1 and 20)`.
- Add `pack_size integer not null default 10 check (pack_size between 1 and 100)`.
- Note: When a session is created (`go_force_create_session`), all three `go_force_rounds` rows (or Round 1–3 configs) are initialized with their configured `pack_size` and `go_limit` (inheriting `go_force_page_settings` unless overridden at creation), with Round 1 in `'pending'` until `go_force_start_session` transitions Round 1 to `'active'` and snapshots eligible games.

### 2.4 `go_force_packs` (New)

| Field | Type & Constraints | Notes |
|---|---|---|
| `id` | `uuid primary key default gen_random_uuid()` | Pack identifier |
| `round_id` | `uuid not null references go_force_rounds(id) on delete cascade` | Owning round |
| `pack_number` | `integer not null check (pack_number > 0)` | 1-based sequence within round (`unique (round_id, pack_number)`) |
| `opened_at` | `timestamptz not null default now()` | Timestamp when GM opened the pack |
| `voting_deadline_at` | `timestamptz null` | Optional deadline if `round_voting_timed` is enabled |
| `closed_at` | `timestamptz null` | Null while voting is open; set on close (manual, auto-close, or timeout) |
| `created_at` | `timestamptz not null default now()` | Audit timestamp |

### 2.5 `go_force_pack_cards` (New)

| Field | Type & Constraints | Notes |
|---|---|---|
| `id` | `uuid primary key default gen_random_uuid()` | Pack card slot identifier |
| `pack_id` | `uuid not null references go_force_packs(id) on delete cascade` | Owning pack |
| `round_id` | `uuid not null references go_force_rounds(id) on delete cascade` | Denormalized for unique game-per-round enforcement (`unique (round_id, session_game_id)`) |
| `session_game_id` | `uuid not null references go_force_session_games(id) on delete cascade` | Snapshotted game |
| `card_order` | `integer not null check (card_order > 0)` | Display slot order (`unique (pack_id, card_order)`) |
| `advancement_outcome` | `text not null default 'pending' check (in ('pending', 'advanced', 'eliminated'))` | Resolved on pack close (`go_count >= 1` -> `'advanced'`, else `'eliminated'`) |

### 2.6 `go_force_pack_votes` (New)

| Field | Type & Constraints | Notes |
|---|---|---|
| `id` | `uuid primary key default gen_random_uuid()` | Vote row identifier |
| `pack_card_id` | `uuid not null references go_force_pack_cards(id) on delete cascade` | Target card in open pack |
| `pack_id` | `uuid not null references go_force_packs(id) on delete cascade` | Denormalized for pack-level queries & lock-in validation |
| `participant_account_id` | `uuid not null references public.accounts(id) on delete cascade` | Voter account |
| `created_at` | `timestamptz not null default now()` | Presence of a row = `'go'` vote; absence on close = pass (`no-go`). `unique (pack_card_id, participant_account_id)` |

### 2.7 `go_force_pack_lock_ins` (New)

| Field | Type & Constraints | Notes |
|---|---|---|
| `pack_id` | `uuid not null references go_force_packs(id) on delete cascade` | Target pack |
| `participant_account_id` | `uuid not null references public.accounts(id) on delete cascade` | Locked-in participant |
| `locked_at` | `timestamptz not null default now()` | When participant locked in; row is deleted if participant unlocks while pack is open |
| Primary key | `(pack_id, participant_account_id)` | One lock-in state per participant per pack |

---

## 3. State Transitions & Validation Rules

### 3.1 Session Lifecycle
- `ready` → `live`: Triggered by `go_force_start_session`. Snapshots eligible annual games into `go_force_session_games`, activates Round 1 (`status = 'active'`). Does **not** require `>= 1` pre-rostered participant if `self_join_enabled = true` (allows open lobby sessions).
- `live` → `stopped_no_finalists`: Triggered when the last game in Round 1 or Round 2 is drawn and closed, and `advanced_count = 0`.
- `live` → `final_ballot`: Triggered when the last game in Round 3 is drawn and closed, `advanced_count >= 1`, and active Round 3 `go`-voter minimum is met (or relaxed if active count < configured minimum, clamped to active count).
- `final_ballot` → `complete`: Triggered when `go_force_close_final_ballot` runs (manually, on timer expiry, or automatically when all **Active** participants submit) and at least `1` submitted finalist vote exists. Inserts/updates `go_force_results` with all tied highest-vote `winner_game_ids`.

### 3.2 Pack Lifecycle
1. **Open (`go_force_open_pack`)**:
   - Preconditions: Session is `live`, active round exists, no pack in the round currently has `closed_at is null`, and undrawn pool size `> 0`.
   - Draws `min(round.pack_size, remaining_pool_size)` shuffled game IDs into `go_force_packs` + `go_force_pack_cards`.
   - Sets `voting_deadline_at` if `round_voting_timed` is enabled.
2. **Vote & Lock-In (`go_force_submit_pack_selection`, `go_force_unlock_pack_selection`)**:
   - Preconditions: Pack is open (`closed_at is null`), timer not expired, caller is an **Active** participant (`active = true`).
   - Validates `used_go_in_earlier_packs_of_round + selected_go_cards_in_this_pack <= round.go_limit`.
   - Replaces participant's `go_force_pack_votes` rows for this pack and upserts `go_force_pack_lock_ins`.
   - Checks auto-close: if `count(active participants who locked in) >= count(active participants)` (and active count > 0), immediately invokes pack closure inside the same transaction.
3. **Toggle Active/Away (`go_force_set_participant_active`)**:
   - Self-service or facilitator updates `go_force_session_participants.active`.
   - If set to `false` while a pack is open: re-evaluates pack auto-close (and deletes any unsubmitted lock-in? No—if they already locked in, their lock-in & `go` votes stay recorded; if they didn't lock in, removing them from Active denominator may trigger auto-close immediately!). Same auto-close check runs if `status = 'final_ballot'`.
   - If set to `true` while a pack is open: participant can vote/lock in before close.
4. **Close (`go_force_close_pack`)**:
   - Sets `closed_at = now()`.
   - Updates `go_force_pack_cards.advancement_outcome`: `'advanced'` if `>= 1` `go_force_pack_votes` row exists for `pack_card_id`, else `'eliminated'`.
   - Checks round completion: if `drawn_count_in_round >= round_pool_size`, marks round `'complete'` and advances to next round, `stopped_no_finalists`, or `final_ballot`.
