# Phase 0 Research: Go Force v2 TCG Pack Selection

**Feature**: `017-go-force-tcg-packs`  
**Date**: 2026-12-02

## 1. Random Pack Drawing & Removal of Wheel of Names

- **Decision**: Replace Wheel of Names (`apps/web/src/features/go-force/wheel-of-names-client.ts`, `roulette-reveal.tsx`, `wheel-animation.ts`, and `go_force_round_fallback_queues` / `wheel_fallback_enabled` flows) with server-side cryptographically secure Fisher-Yates shuffling (`node:crypto` `randomInt`) executed in the Next.js server action and persisted atomically via a Postgres RPC (`go_force_open_pack`).
- **Rationale**:
  - `node:crypto` `randomInt` provides unbiased uniform sampling without modulo bias, zero network latency, zero external API keys, and zero live-show outage risk.
  - Persisting the drawn card IDs in a dedicated pack table inside a `FOR UPDATE` row lock on `go_force_sessions` / `go_force_rounds` prevents duplicate draws within a round and guarantees idempotency against double-clicks.
- **Alternatives Considered**:
  - *External randomness beacon (`drand`) or `RANDOM.ORG` Signed API*: Rejected because live show reliability and in-app card presentation outweigh third-party cryptographic receipts; external calls re-introduce latency/outage handling.
  - *Pure Postgres `ORDER BY random()`*: Acceptable, but shuffling in Node with `crypto.randomInt` before calling `go_force_open_pack(target_session, drawn_game_ids[])` (validated in SQL against the round's remaining undrawn pool) gives CSPRNG guarantees while keeping SQL validation authoritative.

## 2. Coexistence of Pack Tables vs. Legacy `go_force_selections`

- **Decision**: Introduce dedicated pack entities (`go_force_packs`, `go_force_pack_cards`, `go_force_pack_votes`, `go_force_pack_lock_ins`) alongside a `session_mode` discriminator (`'packs'` for all new sessions, `'selections'` default for existing rows) while keeping `go_force_selections` and `go_force_game_votes` read-only for previously completed sessions.
- **Rationale**:
  - Preserves historical results on `/go-force/results/[sessionId]` for completed selection-based sessions (FR-016) without risky data backfills or distorting 1-to-1 `selection_id` constraints (`go_force_selections` assumes one game per row with `selection_order`).
  - Allows clean relational integrity for multi-card packs (`pack_number`, `card_order`, `advancement_outcome`), per-pack lock-ins, and `go`-only vote rows.
- **Alternatives Considered**:
  - *Grouping multiple `go_force_selections` rows by a nullable `pack_number`*: Rejected because existing RPCs, unique constraints, and `selection_order` semantics assume sequential single-game votes and `no-go` / `abstain` rows per selection.

## 3. Open Self-Join, Spectator Access, and Ballot Privacy (RLS)

- **Decision**:
  - Add `self_join_enabled boolean not null default true` on `go_force_sessions` (initialized from `go_force_page_settings.default_self_join_enabled`).
  - Broaden `SELECT` RLS on active sessions (`ready`, `live`, `final_ballot`, plus completed/stopped sessions for connected viewers via `go_force_can_view_live_session`) and `realtime.messages` (`go-force:session:<id>`) to **any authenticated user**, while keeping `anon` restricted to published results (`go_force_public_results_ready`).
  - Enforce **strict open-pack vote privacy** in RLS and queries: while a pack is open (`closed_at is null`), `go_force_pack_votes` rows are readable **only** by `participant_account_id = auth.uid()` (not even the facilitator sees individual picks until close). Facilitators, active players, and spectators read only `go_force_pack_lock_ins` counts (`locked / active`) via an aggregate/safe projection until `closed_at is not null`. Once closed, `go` votes become readable to session viewers so champions are revealed.
- **Rationale**:
  - Enables signed-in spectators to watch live pack opens and join mid-session (`go_force_self_join_session`) without exposing in-progress votes to the facilitator's shared stream screen or other players.
  - Matches existing private Supabase Realtime Broadcast architecture (`realtime-broadcast.ts`), where broadcasts carry only `{ sessionId }` and clients re-fetch authorized server state.
- **Alternatives Considered**:
  - *Allowing `anon` spectators*: Rejected per spec assumption (site sign-in remains required for live session viewing and voting).
  - *Sending individual choices to the facilitator before close*: Rejected because the facilitator often shares their screen on stream/Discord.

## 4. Dynamic Active/Away Roster, Auto-Close, and Removal of 80% Threshold

- **Decision**:
  - Reuse `go_force_session_participants.active` for self-service and facilitator **Active / Away** toggling via `go_force_set_participant_active(target_session, target_account, is_active)`.
  - Create sessions with `0..64` initial participants (removing the hard minimum-1 pre-roster requirement at creation when self-join is enabled, while still requiring `>= 1` active participant to start or open voting if preferred—Wait: allow starting a `ready` session even with `0` initial participants so open-join shows can start and let players join live!).
  - Maintain an explicit `go_force_pack_lock_ins` table (`pack_id`, `participant_account_id`, `locked_at`). Toggling `active = false` while a pack is open immediately evaluates `locked_active_count >= total_active_count` (when `total_active_count > 0`) and auto-closes the pack inside the same DB transaction if satisfied.
  - Remove the `80%` `COMPLETION_THRESHOLD` and `incomplete_vote_threshold` rejection from final ballot closure: `go_force_close_final_ballot` completes the session (`status = 'complete'`) whenever `>= 1` submitted finalist vote exists, and `auto-closes` the final ballot when all currently `Active` participants have submitted.
  - Evaluate `minimum_round_three_go_voters` (if configured) strictly against **Active** participants.
- **Rationale**: Eliminates stalled packs and invalidated sessions when players come and go, while keeping Round 1–3 `go` quotas fair for late joiners (`go_limit - used_go_in_round`, no retroactive abstention penalties).
- **Alternatives Considered**:
  - *Inferred presence via Realtime Presence only*: Rejected because transient tab disconnects/reloads would falsely mark voters Away during a pack; explicit Active/Away state in Postgres is deterministic and inspectable by both player and GM.

## 5. Configurable Pack Sizes, `Go` Limits, and Timers

- **Decision**:
  - Store global defaults on `go_force_page_settings`:
    - `round_1_pack_size` (default `10`), `round_2_pack_size` (default `5`), `round_3_pack_size` (default `2`), each `between 1 and 100`.
    - `round_1_go_limit` (default `3`), `round_2_go_limit` (default `2`), `round_3_go_limit` (default `1`), each `between 1 and 20`.
    - `round_voting_timed` (default `false` — manual + auto-close by default), `round_voting_seconds` (default `60`), `final_ballot_timed` (default `false`), `final_ballot_seconds` (default `60`).
  - Copy/override pack sizes and `go` limits into `go_force_rounds` (`pack_size`, `go_limit`) on session creation, replacing the old fixed `check (go_limit = 4 - round_number)` constraint on `go_force_rounds`.
- **Rationale**: Lets admins tune defaults globally and still adapt a specific session (e.g., 8 players instead of 5) without mutating past or active sessions.

## 6. TCG Card Presentation, Reveal Modes, and Web Audio Cues

- **Decision**:
  - Build pure CSS 3D card-flip + pack-rip transitions (`rotateY(180deg)`, stagger delay per card, foil shimmer) inside `components/go-force/` honoring `prefers-reduced-motion: reduce` (instant reveal when enabled).
  - Support a client-side facilitator presenter toggle (**Auto-flip all** vs **Flip 1-by-1** in Rounds 2 and 3) without altering server voting eligibility—pack voting is open immediately in DB upon `go_force_open_pack`.
  - Keep card faces compact (3:4 cover art or monogram, Title, primary genre pill, release date, single-line developer, `Go` selection badge, and Info/Trailer button opening a modal with publisher, full genres, platforms, exact release date, and safe YouTube link).
  - Synthesize lightweight chime tones via the browser Web Audio API (`AudioContext`) on pack open/close transitions with a persistent mute toggle (`localStorage`), zero external audio assets, and silent graceful fallback if blocked by autoplay policy.
- **Rationale**: Zero bundle bloat, works cleanly across desktop stream view and mobile player screens, and adheres to existing design tokens (`globals.css`) and accessibility standards.
