# Tasks: Go Force v2 TCG Pack Selection

**Input**: Design documents from `specs/017-go-force-tcg-packs/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/go-force-tcg-packs.md`, `quickstart.md`

**Organization**: Tasks are grouped by user story (`US1`–`US4`) so each increment can be implemented and tested independently. Every constrained field cites its canonical definition in `specs/017-go-force-tcg-packs/data-model.md`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story label (`[US1]`, `[US2]`, `[US3]`, `[US4]`) — omitted in Setup, Foundational, and Polish phases
- Exact file paths are included in every task description

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Prepare Next.js guidance review, domain types, and clean removal of Wheel of Names artifacts.

- [X] T001 Review Next.js 16 server-action, caching, and navigation docs under `apps/web/node_modules/next/dist/docs/` per `apps/web/AGENTS.md`
- [X] T002 Update Go Force TypeScript domain types for pack sizes, `go` limits, `session_mode`, `self_join_enabled`, `GoForcePack`, `GoForcePackCard`, `GoForcePackVote`, and `GoForcePackLockIn` per `data-model.md` in `apps/web/src/features/go-force/types.ts`
- [X] T003 [P] Remove obsolete Wheel of Names modules (`apps/web/src/features/go-force/wheel-of-names-client.ts`, `apps/web/src/features/go-force/wheel-animation.ts`, `apps/web/src/components/go-force/roulette-reveal.tsx`) and `getWheelOfNamesApiKey` from `apps/web/src/lib/env.ts`
- [X] T004 [P] Remove obsolete Wheel of Names unit and E2E specs (`apps/web/tests/unit/go-force/wheel-of-names-client.test.ts`, `apps/web/tests/unit/go-force/wheel-animation.test.ts`, `apps/web/tests/unit/go-force/wheel-of-names-removal.test.ts`, `apps/web/tests/unit/go-force/roulette-reveal.test.tsx`, `apps/web/tests/unit/go-force-wheel-fallback.test.ts`, `apps/web/tests/e2e/go-force-wheel-fallback.spec.ts`)

---

## Phase 2: Foundational (Database Schema, Core Rules & Privacy Foundation)

**Purpose**: Establish the database schema, RLS privacy rules, CSPRNG shuffler, and shared rules/access helpers that block all user stories.

**⚠️ CRITICAL**: Complete this phase before implementing any user story.

- [X] T005 Create schema migration in `supabase/migrations/0019_go-force-tcg-packs.sql` altering `go_force_page_settings` (`go_force_page_settings.round_1_pack_size`, `go_force_page_settings.round_2_pack_size`, `go_force_page_settings.round_3_pack_size`, `go_force_page_settings.round_1_go_limit`, `go_force_page_settings.round_2_go_limit`, `go_force_page_settings.round_3_go_limit`, `go_force_page_settings.default_self_join_enabled`, `go_force_page_settings.round_voting_timed`, `go_force_page_settings.round_voting_seconds`, `go_force_page_settings.final_ballot_timed`, `go_force_page_settings.final_ballot_seconds`, `go_force_page_settings.minimum_round_three_go_voters`, dropping `wheel_fallback_enabled` per `data-model.md`), altering `go_force_sessions` (`go_force_sessions.session_mode`, `go_force_sessions.self_join_enabled`, dropping `wheel_fallback_enabled` per `data-model.md`), updating `go_force_rounds` (`go_force_rounds.go_limit`, `go_force_rounds.pack_size` per `data-model.md`), and creating `go_force_packs` (`go_force_packs.id`, `go_force_packs.round_id`, `go_force_packs.pack_number`, `go_force_packs.opened_at`, `go_force_packs.voting_deadline_at`, `go_force_packs.closed_at`, `go_force_packs.created_at` per `data-model.md`), `go_force_pack_cards` (`go_force_pack_cards.id`, `go_force_pack_cards.pack_id`, `go_force_pack_cards.round_id`, `go_force_pack_cards.session_game_id`, `go_force_pack_cards.card_order`, `go_force_pack_cards.advancement_outcome` per `data-model.md`), `go_force_pack_votes` (`go_force_pack_votes.id`, `go_force_pack_votes.pack_card_id`, `go_force_pack_votes.pack_id`, `go_force_pack_votes.participant_account_id`, `go_force_pack_votes.created_at` per `data-model.md`), and `go_force_pack_lock_ins` (`go_force_pack_lock_ins.pack_id`, `go_force_pack_lock_ins.participant_account_id`, `go_force_pack_lock_ins.locked_at` per `data-model.md`)
- [X] T006 Add RLS policies and access-helper functions in `supabase/migrations/0019_go-force-tcg-packs.sql` allowing authenticated live viewing of active/completed sessions and `realtime.messages` (`go-force:session:<id>`), enforcing open-pack privacy on `go_force_pack_votes` (`participant_account_id = auth.uid()` until `go_force_packs.closed_at` per `data-model.md`), and exposing safe `go_force_pack_lock_ins` counts
- [X] T007 [P] Implement server-side `node:crypto` `randomInt` Fisher-Yates pack shuffler in `apps/web/src/features/go-force/pack-shuffle.ts`
- [X] T008 [P] Update configurable pack/round rules and remove the 80% global `COMPLETION_THRESHOLD` gate in `apps/web/src/features/go-force/rules.ts`
- [X] T009 [P] Update spectator, active-voter, self-join, and facilitator authorization helpers in `apps/web/src/features/go-force/access.ts`
- [X] T010 [P] Write unit tests for `pack-shuffle.ts`, `rules.ts`, and `access.ts` in `apps/web/tests/unit/go-force/pack-shuffle.test.ts`, `apps/web/tests/unit/go-force/rules.test.ts`, and `apps/web/tests/unit/go-force/access.test.ts`

**Checkpoint**: Migration schema, RLS privacy, shuffler, and core rules are ready; user stories can now proceed.

---

## Phase 3: User Story 1 - Run a live TCG pack-opening GOTY session (Priority: P1) 🎯 MVP

**Goal**: Enable the game master to open randomized multi-card packs across Rounds 1–3, let active participants toggle `go` votes and lock in/unlock choices privately, auto-close packs on full active lock-in or manual/timer close, advance `>= 1`-`go` cards, and complete the Final Ballot without an 80% threshold.

**Independent Test**: Run a full 85-game session (`10/5/2` packs, `3/2/1` `go` budgets) through Rounds 1–3 and Final Ballot, verifying duplicate-free pack draws, private open-pack votes, lock-in/unlock, auto-close, remainder pack handling, `stopped_no_finalists` on zero advancements, and co-winner Final Ballot completion.

### Tests for User Story 1

- [X] T011 [P] [US1] Add pgTAP tests covering `go_force_open_pack`, `go_force_submit_pack_selection`, `go_force_unlock_pack_selection`, `go_force_close_pack`, `go_force_expire_pack`, open-pack RLS privacy, and `go_force_close_final_ballot` without 80% gate in `supabase/tests/database/go-force-tcg-packs.test.sql`
- [X] T012 [P] [US1] Update unit tests for pack actions, ballot actions, schemas, and quotas in `apps/web/tests/unit/go-force/game-actions.test.ts`, `apps/web/tests/unit/go-force/ballot-actions.test.ts`, `apps/web/tests/unit/go-force/schemas.test.ts`, and `apps/web/tests/unit/go-force/player-go-vote-quotas.test.ts`
- [X] T013 [P] [US1] Update E2E live session flow test for multi-card packs, lock-in auto-close, and Final Ballot completion in `apps/web/tests/e2e/go-force-session.spec.ts`

### Implementation for User Story 1

- [X] T014 [US1] Implement `go_force_open_pack`, `go_force_submit_pack_selection`, `go_force_unlock_pack_selection`, `go_force_close_pack`, and `go_force_expire_pack` RPCs in `supabase/migrations/0019_go-force-tcg-packs.sql` enforcing `go_force_packs.pack_number`, `go_force_packs.voting_deadline_at`, `go_force_packs.closed_at`, `go_force_pack_cards.round_id`, `go_force_pack_cards.session_game_id`, `go_force_pack_cards.card_order`, `go_force_pack_cards.advancement_outcome`, `go_force_pack_votes.pack_card_id`, `go_force_pack_votes.pack_id`, `go_force_pack_lock_ins.pack_id`, and `go_force_rounds.go_limit`/`go_force_rounds.pack_size` per `data-model.md`
- [X] T015 [US1] Update `go_force_submit_final_ballot`, `go_force_close_final_ballot`, and `go_force_expire_final_ballot` in `supabase/migrations/0019_go-force-tcg-packs.sql` to remove the 80% global threshold, require `>= 1` submitted finalist vote, and auto-close on full active submission
- [X] T016 [US1] Add Zod schemas for pack vote submission, unlock, and close forms in `apps/web/src/features/go-force/schemas.ts`
- [X] T017 [US1] Replace roulette/wheel draw actions with CSPRNG `openGoForcePack`, `submitGoForcePackVotes`, `unlockGoForcePackVotes`, `closeGoForcePack`, and `expireGoForcePack` in `apps/web/src/features/go-force/game-actions.ts` and update `apps/web/src/features/go-force/ballot-actions.ts`
- [X] T018 [P] [US1] Update `go_limit`-aware round quota and pack-based advancement summaries in `apps/web/src/features/go-force/player-go-vote-quotas.ts` and `apps/web/src/features/go-force/round-advancement-summary.ts`
- [X] T019 [US1] Update facilitator and player session data loaders to fetch active packs, pack cards, private caller votes, aggregate lock-in counts, and deck-remaining counts in `apps/web/src/features/go-force/session-queries.ts`
- [X] T020 [US1] Update facilitator pack-opening, deck counter, lock-in progress, manual close, and round advancement UI in `apps/web/src/components/go-force/facilitator-session.tsx` and `apps/web/src/components/go-force/round-advancement-card.tsx`
- [X] T021 [US1] Update player pack card selection, remaining `go` budget display, Lock In / Edit controls, and Final Ballot UI in `apps/web/src/components/go-force/player-session.tsx`

**Checkpoint**: Core live TCG pack session (`US1`) is independently playable end-to-end and testable.

---

## Phase 4: User Story 2 - Join openly and step in or away mid-session (Priority: P1)

**Goal**: Allow any signed-in site user to self-join an active/ready session without manual roster pre-addition, let participants and facilitators toggle `Active / Away` status, and trigger pack/ballot auto-close cleanly whenever `Active` participants change.

**Independent Test**: Start a session with open self-join enabled, join mid-pack with a fresh signed-in user, toggle another participant Away mid-pack to verify immediate auto-close and Round 3 active-only minimums, and toggle self-join closed from the facilitator screen.

### Tests for User Story 2

- [X] T022 [P] [US2] Add pgTAP tests for `go_force_self_join_session`, `go_force_set_self_join`, `go_force_set_participant_active` mid-pack/mid-ballot auto-close, and active-only Round 3 minimums in `supabase/tests/database/go-force-tcg-packs.test.sql`
- [X] T023 [P] [US2] Update unit tests for self-join and Active/Away actions and components in `apps/web/tests/unit/go-force/session-actions.test.ts` and `apps/web/tests/unit/go-force/late-player-session.test.tsx`
- [X] T024 [P] [US2] Update E2E test for live open self-join, self-join lock toggle, and Active/Away auto-close in `apps/web/tests/e2e/go-force-live-player.spec.ts`

### Implementation for User Story 2

- [X] T025 [US2] Implement `go_force_self_join_session`, `go_force_set_self_join`, and `go_force_set_participant_active` RPCs (and update `go_force_start_session` to permit `0` pre-rostered participants when `go_force_sessions.self_join_enabled` is true per `data-model.md`) in `supabase/migrations/0019_go-force-tcg-packs.sql`
- [X] T026 [US2] Add `selfJoinGoForceSession`, `toggleGoForceSelfJoin`, and `toggleGoForceParticipantActive` server actions (with Realtime broadcast) in `apps/web/src/features/go-force/session-actions.ts` and schemas in `apps/web/src/features/go-force/admin-schemas.ts`
- [X] T027 [US2] Update Go Force landing page to expose active session link and one-click self-join / spectate CTA for signed-in users in `apps/web/src/app/go-force/page.tsx`
- [X] T028 [US2] Add self-join banner and self-service Active/Away toggle controls in `apps/web/src/components/go-force/player-session.tsx`
- [X] T029 [US2] Add facilitator self-join toggle and per-participant Active/Away override controls in `apps/web/src/components/go-force/facilitator-session.tsx`

**Checkpoint**: Open self-join and dynamic Active/Away roster management (`US2`) work seamlessly alongside live pack voting.

---

## Phase 5: User Story 3 - Follow the show standalone without Discord & inspect TCG cards (Priority: P2)

**Goal**: Deliver an engaging, stream-ready TCG pack-rip & 3D card-flip presentation with compact card faces, a quick-inspect metadata/trailer modal, spectator viewing for signed-in non-voters, optional Round 2/3 1-by-1 presenter flip mode, `prefers-reduced-motion` support, and muteable Web Audio transition chimes.

**Independent Test**: Load a live session as a signed-in spectator and as a voter without voice chat, open/close packs to verify flip animations (and instant reveals under reduced motion), inspect full metadata/trailer in the modal, test Round 2/3 Flip 1-by-1 mode, and verify muteable Web Audio cues.

### Tests for User Story 3

- [X] T030 [P] [US3] Add unit tests for `TcgPackStage`, `TcgGameCard`, `GameInspectModal`, and `PackSoundCues` in `apps/web/tests/unit/go-force/tcg-pack-stage.test.tsx` and `apps/web/tests/unit/go-force/game-inspect-modal.test.tsx`
- [X] T031 [P] [US3] Update realtime & accessibility Playwright specs for spectator viewing, inspect modal keyboard navigation, reduced-motion, and live pack updates within 2s in `apps/web/tests/e2e/go-force-realtime.spec.ts` and `apps/web/tests/e2e/go-force-accessibility.spec.ts`

### Implementation for User Story 3

- [X] T032 [US3] Allow signed-in non-roster users to load live session views (`getPlayerSessionView`) as spectators in `apps/web/src/features/go-force/session-queries.ts` and `apps/web/src/app/go-force/session/[sessionId]/page.tsx`
- [X] T033 [P] [US3] Build `TcgGameCard` component showing cover art/monogram fallback, title, primary genre pill, release date, developer, champion badges, and inspect trigger in `apps/web/src/components/go-force/tcg-game-card.tsx`
- [X] T034 [P] [US3] Build accessible `GameInspectModal` reusing safe YouTube URL validation from `game-details-card.tsx` to display full genres, publisher, platforms, release date, and trailer link in `apps/web/src/components/go-force/game-inspect-modal.tsx`
- [X] T035 [P] [US3] Build muteable `PackSoundCues` Web Audio chime component (`localStorage` persisted mute state, autoplay-safe fallback) in `apps/web/src/components/go-force/pack-sound-cues.tsx`
- [X] T036 [US3] Build `TcgPackStage` with pack-rip + staggered 3D card-flip CSS animations, `prefers-reduced-motion` support, and Round 2/3 optional Flip 1-by-1 presenter controls in `apps/web/src/components/go-force/tcg-pack-stage.tsx` (and card/flip styles in `apps/web/src/app/globals.css`)
- [X] T037 [US3] Integrate `TcgPackStage`, `TcgGameCard`, `GameInspectModal`, and `PackSoundCues` into `apps/web/src/components/go-force/facilitator-session.tsx` and `apps/web/src/components/go-force/player-session.tsx`

**Checkpoint**: Standalone web spectator/player presentation (`US3`) is complete and visually/accessibility verified.

---

## Phase 6: User Story 4 - Configure pack rules and review pack-by-pack results (Priority: P2)

**Goal**: Let admins configure global default pack sizes, `go` limits, self-join, and timer defaults, override pack sizes and `go` limits per session on creation, and render pack-by-pack round history on the published results page while preserving legacy `'selections'` session readability.

**Independent Test**: Update admin defaults, create a session with custom per-session pack sizes and `go` limits, complete and publish the session, and verify both the new pack-by-pack results page and a seeded legacy `'selections'` results page render accurately.

### Tests for User Story 4

- [X] T038 [P] [US4] Add pgTAP tests for `go_force_create_session` per-session `pack_size`/`go_limit` overrides and `go_force_page_settings` constraints in `supabase/tests/database/go-force-session-create.test.sql`
- [X] T039 [P] [US4] Update unit tests for admin settings/session overrides and pack-by-pack/legacy results rendering in `apps/web/tests/unit/go-force/admin-schemas.test.ts`, `apps/web/tests/unit/go-force/admin-controls.test.tsx`, `apps/web/tests/unit/go-force/admin-queries.test.ts`, and `apps/web/tests/unit/go-force/results-page.test.tsx`
- [X] T040 [P] [US4] Update E2E admin configuration and pack-by-pack + legacy results Playwright specs in `apps/web/tests/e2e/go-force-admin.spec.ts` and `apps/web/tests/e2e/go-force-results.spec.ts`

### Implementation for User Story 4

- [X] T041 [US4] Update `go_force_create_session` in `supabase/migrations/0019_go-force-tcg-packs.sql` to accept `0..64` initial participants, optional per-session `pack_sizes` and `go_limits`, and `self_join_enabled`, persisting `go_force_sessions.session_mode` (`'packs'`), `go_force_sessions.self_join_enabled`, `go_force_rounds.pack_size`, and `go_force_rounds.go_limit` per `data-model.md`
- [X] T042 [US4] Update admin schemas (`goForceVotingSettingsSchema`, `createSessionSchema`) and actions (`updateGoForcePageSettings`) in `apps/web/src/features/go-force/admin-schemas.ts`, `apps/web/src/features/go-force/admin-actions.ts`, and `apps/web/src/features/go-force/session-actions.ts` validating `go_force_page_settings.round_1_pack_size`..`round_3_pack_size`, `go_force_page_settings.round_1_go_limit`..`round_3_go_limit`, `go_force_page_settings.default_self_join_enabled`, `go_force_page_settings.round_voting_timed`, `go_force_page_settings.round_voting_seconds`, `go_force_page_settings.final_ballot_timed`, `go_force_page_settings.final_ballot_seconds`, and `go_force_page_settings.minimum_round_three_go_voters` per `data-model.md`
- [X] T043 [US4] Update `getGoForcePageSettings` and `getGoForceAdminData` defaults/projections in `apps/web/src/features/go-force/admin-queries.ts`
- [X] T044 [US4] Update `AdminControls` UI with global pack size, `go` limit, timer, and self-join defaults plus per-session override inputs on session creation in `apps/web/src/components/go-force/admin-controls.tsx`
- [X] T045 [US4] Update `getPublishedResults` and `ResultsPage` to render pack-by-pack Round 1–3 history (cards, `go` champions, advancement outcomes) when `go_force_sessions.session_mode` is `'packs'` while preserving legacy `'selections'` rendering in `apps/web/src/features/go-force/results-queries.ts` and `apps/web/src/components/go-force/results-page.tsx`

**Checkpoint**: Admin configurability and pack-by-pack + legacy results (`US4`) are complete.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Align E2E fixtures, verify full quality gates, and validate end-to-end flows from `quickstart.md`.

- [X] T046 Update Go Force Playwright test fixtures and legacy migration tests (`supabase/tests/database/go-force-wheel-fallback.test.sql`, `supabase/tests/database/go-force-wheelofnames.test.sql`, `supabase/tests/database/go-force-session-flow.test.sql`, `supabase/tests/database/go-force-voting-timers.test.sql`, `supabase/tests/database/go-force-round-three-quorum.test.sql`) in `apps/web/tests/e2e/support/go-force-fixtures.ts` and `supabase/tests/database/`
- [X] T047 [P] Update `apps/web/tests/e2e/go-force-advancement-summary.spec.ts` and `apps/web/tests/e2e/go-force-session-metadata.spec.ts` for TCG pack workflows
- [X] T048 Run `npm run typecheck`, `npm run lint`, `npm run test:unit`, `npm run test:database`, `npm run test:e2e`, and `npm run test:a11y` from `apps/web/` and resolve any failures per `specs/017-go-force-tcg-packs/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1 (`T002`, `T003`) — BLOCKS all user stories (`US1`–`US4`).
- **Phase 3 (US1 - Live TCG Packs, P1)**: Depends on Phase 2 — MVP core flow.
- **Phase 4 (US2 - Open Self-Join & Active/Away, P1)**: Depends on Phase 2 and integrates cleanly with US1 pack/ballot screens (`T014`, `T015`, `T020`, `T021`).
- **Phase 5 (US3 - Standalone Web & TCG Card Presentation, P2)**: Depends on Phase 2 and US1 (`T019`, `T020`, `T021`).
- **Phase 6 (US4 - Configurable Rules & Pack Results, P2)**: Depends on Phase 2; `T041`–`T044` can run in parallel with US3 after Phase 2, and `T045` depends on US1 pack schema (`T014`).
- **Phase 7 (Polish)**: Depends on all desired user stories (`US1`–`US4`) completing.

### Parallel Opportunities

- Within **Phase 1**: `T003` and `T004` run in parallel after or alongside `T001`–`T002`.
- Within **Phase 2**: `T007`, `T008`, `T009` run in parallel alongside `T005`–`T006`, followed by `T010`.
- Within **Phase 3 (US1)**: `T011`, `T012`, `T013` test scaffolding run in parallel; `T018` runs in parallel with `T016`–`T017`.
- Within **Phase 5 (US3)**: `T033`, `T034`, `T035` (`TcgGameCard`, `GameInspectModal`, `PackSoundCues`) build independently in parallel before `T036`–`T037`.
- Within **Phase 6 (US4)**: `T038`, `T039`, `T040` test tasks run in parallel; `T042`–`T043` run alongside `T041`.

### Parallel Example: User Story 3

```bash
# Build independent TCG UI primitives in parallel:
Task: "T033 [P] [US3] Build TcgGameCard in apps/web/src/components/go-force/tcg-game-card.tsx"
Task: "T034 [P] [US3] Build GameInspectModal in apps/web/src/components/go-force/game-inspect-modal.tsx"
Task: "T035 [P] [US3] Build PackSoundCues in apps/web/src/components/go-force/pack-sound-cues.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 + User Story 2)

1. Complete **Phase 1 (Setup)** and **Phase 2 (Foundational)** (`0019_go-force-tcg-packs.sql` + shuffler + rules + access).
2. Complete **Phase 3 (US1)** — delivers playable live TCG pack draws, private voting, auto-close, and Final Ballot without 80% block.
3. Complete **Phase 4 (US2)** — adds open self-join and Active/Away come-and-go support, solving all core bottlenecks from the prior GOTY run.
4. **STOP & VALIDATE**: Run unit + pgTAP + Playwright E2E checks against Scenarios 1–3 in `quickstart.md`.

### Incremental Delivery

5. Complete **Phase 5 (US3)** — upgrades the live stage with pack-rip/card-flip animation, Flip 1-by-1 presenter mode, Quick Inspect modal, spectator viewing, and Web Audio cues.
6. Complete **Phase 6 (US4)** — adds admin/session pack & `go` configurability and pack-by-pack + legacy results history.
7. Complete **Phase 7 (Polish)** — full lint, typecheck, unit, database, E2E, and accessibility sign-off.
