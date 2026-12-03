# Data Model: Go Force GOTY Call Mechanic

**Feature**: `018-goty-call-mechanic`  
**Date**: 2026-12-03

## 1. Entity Overview

```text
go_force_session_participants (existing, extended)
   ├── goty_call_used (boolean, default false)
   │
   ├──▶ go_force_goty_calls (new)
   │      ├── pack_id (nullable -> go_force_packs, when pack Call)
   │      ├── is_final_ballot (boolean, true when Final Ballot Call)
   │      ├── session_game_id (-> go_force_session_games)
   │      └── outcome ('pending' | 'succeeded' | 'clashed')
   │
   └──▶ go_force_goty_endorsements (new, created on Call 'succeeded')
          ├── session_game_id (-> go_force_session_games)
          ├── source_call_id (-> go_force_goty_calls)
          ├── source_round_number (1 | 2 | 3 | null for Final Ballot)
          └── source_pack_id (nullable -> go_force_packs)

go_force_results (existing, extended)
   ├── final_vote_totals (combined: ordinary + endorsements)
   ├── ordinary_vote_totals (ordinary final ballot votes)
   └── endorsement_totals (surviving endorsement counts per finalist)
```

---

## 2. Schema Changes & Table Definitions

### 2.1 `go_force_session_participants` (Updated)

| Field | Type & Constraints | Default | Notes |
|---|---|---|---|
| `goty_call_used` | `boolean not null` | `false` | Set to `true` atomically only when a Call resolves as `'succeeded'` |

### 2.2 `go_force_goty_calls` (New)

| Field | Type & Constraints | Default | Notes |
|---|---|---|---|
| `id` | `uuid primary key` | `gen_random_uuid()` | Call submission identifier |
| `session_id` | `uuid not null references go_force_sessions(id) on delete cascade` | — | Owning session |
| `round_number` | `integer null check (round_number in (1, 2, 3))` | `null` | `1..3` for pack Calls; `null` for Final Ballot |
| `pack_id` | `uuid null references go_force_packs(id) on delete cascade` | `null` | Non-null for pack Calls; `null` for Final Ballot |
| `is_final_ballot` | `boolean not null` | `false` | `true` for Final Ballot Calls; `false` for pack Calls |
| `caller_account_id` | `uuid not null references accounts(id) on delete cascade` | — | Voter who placed the Call |
| `session_game_id` | `uuid not null references go_force_session_games(id) on delete cascade` | — | Targeted game |
| `outcome` | `text not null check (outcome in ('pending', 'succeeded', 'clashed'))` | `'pending'` | Mutated to `'succeeded'` or `'clashed'` on close |
| `created_at` | `timestamptz not null` | `now()` | Initial submission time |
| `updated_at` | `timestamptz not null` | `now()` | Last edit time while open |
| `resolved_at` | `timestamptz null` | `null` | Timestamp when pack or Final Ballot closed |

**Constraints & Indexes**:
- `check ((is_final_ballot = false and pack_id is not null and round_number is not null) or (is_final_ballot = true and pack_id is null and round_number is null))`
- Unique partial index `go_force_goty_calls_pack_caller_uniq` on `(pack_id, caller_account_id) where pack_id is not null`
- Unique partial index `go_force_goty_calls_ballot_caller_uniq` on `(session_id, caller_account_id) where is_final_ballot = true`
- Index `go_force_goty_calls_session_idx` on `(session_id, outcome, created_at)`

### 2.3 `go_force_goty_endorsements` (New)

| Field | Type & Constraints | Default | Notes |
|---|---|---|---|
| `id` | `uuid primary key` | `gen_random_uuid()` | Endorsement identifier |
| `session_id` | `uuid not null references go_force_sessions(id) on delete cascade` | — | Owning session |
| `session_game_id` | `uuid not null references go_force_session_games(id) on delete cascade` | — | Endorsed game |
| `source_call_id` | `uuid not null unique references go_force_goty_calls(id) on delete cascade` | — | Winning Call (1-to-1) |
| `caller_account_id` | `uuid not null references accounts(id) on delete cascade` | — | Voter who earned the Endorsement |
| `source_round_number` | `integer null check (source_round_number in (1, 2, 3))` | `null` | `1..3` or `null` if earned at Final Ballot |
| `source_pack_id` | `uuid null references go_force_packs(id) on delete set null` | `null` | Source pack if earned in Rounds 1–3 |
| `created_at` | `timestamptz not null` | `now()` | Award timestamp (pack/ballot close) |

**Indexes**:
- Index `go_force_goty_endorsements_session_game_idx` on `(session_id, session_game_id)`

### 2.4 `go_force_results` (Updated)

| Field | Type & Constraints | Default | Notes |
|---|---|---|---|
| `ordinary_vote_totals` | `jsonb not null` | `'{}'::jsonb` | Map of `session_game_id -> ordinary final ballot count` |
| `endorsement_totals` | `jsonb not null` | `'{}'::jsonb` | Map of `session_game_id -> surviving GOTY Endorsement count` |
| `final_vote_totals` | `jsonb not null` | `'{}'::jsonb` | *(Existing)* Combined total (`ordinary + endorsement`) |

---

## 3. State Transitions

### 3.1 GOTY Call Token (`go_force_session_participants.goty_call_used`)
- `false` (Unused): Initialized on participant creation (`go_force_create_session`, `go_force_add_participant`, `go_force_self_join_session`).
- `false` → `true` (Spent): Occurs **only** when a Call placed by this participant resolves with `outcome = 'succeeded'` at pack close or Final Ballot close.
- Clashed Calls (`outcome = 'clashed'`) leave `goty_call_used = false`.

### 3.2 GOTY Call Submission (`go_force_goty_calls.outcome`)
- `pending`: Created/updated via `go_force_submit_pack_selection` or `go_force_submit_final_ballot`. Deleted if withdrawn or if pack selection is unlocked.
- `pending` → `succeeded`: Exactly 1 included `pending` Call at pack close or Final Ballot close.
- `pending` → `clashed`: 2 or more included `pending` Calls at pack close or Final Ballot close.

---

## 4. RLS & Privacy Rules

- **`go_force_goty_calls`**:
  - `SELECT`: Allowed for `caller_account_id = auth.uid()` (voter's own pending Call), OR when `go_force_can_view_live_session(session_id)` is true **and** (`(pack_id is not null and go_force_pack_is_closed(pack_id))` OR `(is_final_ballot and session.status in ('complete', 'stopped_no_finalists', 'incomplete_vote_threshold'))`), OR for public completed results where `go_force_results.results_visible = true`.
  - Direct `INSERT`/`UPDATE`/`DELETE` denied to `authenticated`/`anon`; all mutations go through `SECURITY DEFINER` RPCs.
- **`go_force_goty_endorsements`**:
  - `SELECT`: Allowed for session viewers (`go_force_can_view_live_session(session_id)`) and for public completed results (`go_force_results.results_visible = true`), since Endorsements only exist after close.
  - Direct `INSERT`/`UPDATE`/`DELETE` denied; created exclusively by `_go_force_close_pack_internal` and `_go_force_close_final_ballot_internal`.
