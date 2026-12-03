---

description: "Task list for Go Force GOTY Call Mechanic implementation"
---

# Tasks: Go Force GOTY Call Mechanic

**Input**: Design documents from `/specs/018-goty-call-mechanic/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/go-force-goty-call-api.md`, `quickstart.md`

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., `US1`, `US2`, `US3`)
- Exact file paths are included in every task description.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Establish shared TypeScript types, domain error messages, and pure helper contracts used across all user stories.

- [x] T001 [P] Add GOTY Call, Endorsement, reveal, and results breakdown types (`GotyCallOutcome`, `GotyCallReveal`, `GotyCallHistoryEntry`, `goty_call_used` on `SessionParticipant`, `ordinary_vote_totals` / `endorsement_totals` on results) in `apps/web/src/features/go-force/types.ts`
- [x] T002 [P] Add GOTY Call domain error message mappings (`GOTY_CALL_ALREADY_USED`, `GOTY_CALL_REQUIRES_GO_VOTE`, `GOTY_CALL_INVALID_TARGET`) in `apps/web/src/features/go-force/messages.ts`
- [x] T003 [P] Add pure GOTY Call resolution (`resolveGotyCalls`) and combined tally / co-winner helpers (`combinedFinalTally`, `finalBallotWinners`) in `apps/web/src/features/go-force/rules.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database schema, RLS policies, and core `SECURITY DEFINER` RPC foundations that MUST be complete before any user story UI or server action integration begins.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T004 Create migration `supabase/migrations/0020_go-force-goty-call.sql` adding `go_force_session_participants.goty_call_used` per [data-model.md](file:///C:/Projects/ga-chronicles/specs/018-goty-call-mechanic/data-model.md), creating `go_force_goty_calls` (`go_force_goty_calls.id`, `go_force_goty_calls.session_id`, `go_force_goty_calls.round_number`, `go_force_goty_calls.pack_id`, `go_force_goty_calls.is_final_ballot`, `go_force_goty_calls.caller_account_id`, `go_force_goty_calls.session_game_id`, `go_force_goty_calls.outcome`, `go_force_goty_calls.created_at`, `go_force_goty_calls.updated_at`, `go_force_goty_calls.resolved_at`) and `go_force_goty_endorsements` (`go_force_goty_endorsements.id`, `go_force_goty_endorsements.session_id`, `go_force_goty_endorsements.session_game_id`, `go_force_goty_endorsements.source_call_id`, `go_force_goty_endorsements.caller_account_id`, `go_force_goty_endorsements.source_round_number`, `go_force_goty_endorsements.source_pack_id`, `go_force_goty_endorsements.created_at`) per [data-model.md](file:///C:/Projects/ga-chronicles/specs/018-goty-call-mechanic/data-model.md), and adding `go_force_results.ordinary_vote_totals` and `go_force_results.endorsement_totals` (alongside `go_force_results.final_vote_totals`) per [data-model.md](file:///C:/Projects/ga-chronicles/specs/018-goty-call-mechanic/data-model.md)
- [x] T005 Add RLS `SELECT` policies on `go_force_goty_calls` (enforcing secrecy until pack/ballot close except for `caller_account_id = auth.uid()`) and `go_force_goty_endorsements` in `supabase/migrations/0020_go-force-goty-call.sql`
- [x] T006 [P] Add unit tests for `resolveGotyCalls`, `combinedFinalTally`, and `finalBallotWinners` in `apps/web/tests/unit/go-force/rules.test.ts`

**Checkpoint**: Foundation ready — database schema, RLS policies, types, and pure rules are in place.

---

## Phase 3: User Story 1 - Secretly place and resolve a GOTY Call during pack voting (Priority: P1) 🎯 MVP

**Goal**: Active voters with an unused token can secretly attach a GOTY Call to a `Go`-voted card in an open pack, edit/withdraw it before close, and resolve solo-success vs. multi-Call-clash atomically when the pack closes.

**Independent Test**: Run a live pack with 2+ Active voters; verify secret Call submission on a `Go` card, automatic clearing when `Go` is deselected or unlocked, solo Call token spend + Endorsement creation on close, and multi-Call clash cancellation + token refund on close.

### Implementation for User Story 1

- [x] T007 [US1] Extend `go_force_submit_pack_selection`, `go_force_unlock_pack_selection`, and `_go_force_close_pack_internal` in `supabase/migrations/0020_go-force-goty-call.sql` to validate Active/token/Go-vote preconditions, upsert or delete pending `go_force_goty_calls` rows, and atomically resolve pack Calls (`succeeded` vs `clashed`), update `go_force_session_participants.goty_call_used`, and insert `go_force_goty_endorsements` per [data-model.md](file:///C:/Projects/ga-chronicles/specs/018-goty-call-mechanic/data-model.md)
- [x] T008 [P] [US1] Update `parsePackVotesForm` in `apps/web/src/features/go-force/schemas.ts` to validate optional `gotyCallGameId` and require it to be present in `goGameIds`
- [x] T009 [US1] Update `submitGoForcePackVotes` in `apps/web/src/features/go-force/game-actions.ts` to pass `target_goty_call_game_id` to `go_force_submit_pack_selection`
- [x] T010 [US1] Update `getFacilitatorSessionView` and `getPlayerSessionView` in `apps/web/src/features/go-force/session-queries.ts` to load `participant.goty_call_used`, `viewerPendingCallGameId` for the signed-in voter, and `endorsementCountsByGameId`
- [x] T011 [P] [US1] Add GOTY Call toggle control on `Go`-selected cards (and automatic Call clear when `Go` is toggled off) in `apps/web/src/components/go-force/tcg-game-card.tsx`
- [x] T012 [US1] Wire `gotyCallGameId` state, token availability indicator, and pack submission/unlock behavior in `apps/web/src/components/go-force/tcg-pack-stage.tsx` and `apps/web/src/components/go-force/player-session.tsx`
- [x] T013 [P] [US1] Add unit tests for pack Call schema validation and `submitGoForcePackVotes` in `apps/web/tests/unit/go-force/schemas.test.ts` and `apps/web/tests/unit/go-force/game-actions.test.ts`

**Checkpoint**: User Story 1 is independently functional and testable (MVP complete).

---

## Phase 4: User Story 2 - Carry Endorsements through rounds and resolve Final Ballot Calls (Priority: P1)

**Goal**: Endorsements earned in Rounds 1–3 carry through to the Final Ballot (+1 bonus point each, 0 if eliminated), and remaining token-holders can place a Final Ballot Call for any finalist resolved under the same solo-success / multi-Call-clash rule without tie-breaking.

**Independent Test**: Advance an endorsed game to the Final Ballot alongside unendorsed finalists, submit a Final Ballot Call on a different finalist than the ordinary vote, close the Final Ballot, and verify bonus points, clash refunds, eliminated-game behavior, and co-winner ties.

### Implementation for User Story 2

- [x] T014 [US2] Extend `go_force_submit_final_ballot` and `_go_force_close_final_ballot_internal` in `supabase/migrations/0020_go-force-goty-call.sql` to accept `target_goty_call_game_id`, resolve Final Ballot Calls (`succeeded` vs `clashed`), compute `go_force_results.ordinary_vote_totals`, `go_force_results.endorsement_totals`, and combined `go_force_results.final_vote_totals` per [data-model.md](file:///C:/Projects/ga-chronicles/specs/018-goty-call-mechanic/data-model.md), and preserve all top-tally ties as co-winners
- [x] T015 [P] [US2] Update `parseFinalBallotForm` in `apps/web/src/features/go-force/schemas.ts` to accept optional `gotyCallGameId`
- [x] T016 [US2] Update `submitGoForceFinalBallot` in `apps/web/src/features/go-force/ballot-actions.ts` to pass `target_goty_call_game_id` to `go_force_submit_final_ballot`
- [x] T017 [US2] Add Final Ballot GOTY Call selector (independent of ordinary ballot choice, shown only when token is unused and voter is Active) in `apps/web/src/components/go-force/player-session.tsx`
- [x] T018 [P] [US2] Add unit tests for Final Ballot Call validation and `submitGoForceFinalBallot` in `apps/web/tests/unit/go-force/schemas.test.ts` and `apps/web/tests/unit/go-force/ballot-actions.test.ts`

**Checkpoint**: User Story 2 is independently functional and testable.

---

## Phase 5: User Story 3 - Display live Call reveals, Endorsement badges, and results breakdown (Priority: P2)

**Goal**: Live pack/ballot reveals show Call outcomes (success or clash) and caller names (per existing privacy policy), surviving cards display Endorsement badges, and the published results page shows separate ordinary votes, Endorsement bonuses, combined totals, and full Call history.

**Independent Test**: Complete a session with a successful Call, a clashing Call, and an Endorsement on an eliminated game; verify live reveal banners, card Endorsement badges, and the `/go-force/results/[sessionId]` breakdown and history table.

### Implementation for User Story 3

- [x] T019 [US3] Extend `getFacilitatorSessionView` and `getPlayerSessionView` in `apps/web/src/features/go-force/session-queries.ts` to return `packCallRevealsByPackId` (for closed packs only) and `finalBallotCallReveals` (after Final Ballot close) respecting existing vote-reveal privacy rules
- [x] T020 [P] [US3] Extend `getPublishedResults` in `apps/web/src/features/go-force/results-queries.ts` to return `ordinaryVoteTotals`, `endorsementTotals`, `finalVoteTotals`, and `gotyCallHistory` (including successful Endorsements on eliminated games)
- [x] T021 [US3] Display Endorsement count badges on surviving cards in `apps/web/src/components/go-force/tcg-game-card.tsx` and pack-close Call reveal banners (success vs. clash) in `apps/web/src/components/go-force/tcg-pack-stage.tsx` and `apps/web/src/components/go-force/facilitator-session.tsx`
- [x] T022 [US3] Render separate Ordinary Votes, GOTY Endorsements, Combined Total columns and GOTY Call History section in `apps/web/src/components/go-force/results-page.tsx`
- [x] T023 [P] [US3] Add unit tests for Call reveal visibility in `apps/web/tests/unit/go-force/session-queries.test.ts` and results breakdown/history rendering in `apps/web/tests/unit/go-force/results-page.test.tsx`

**Checkpoint**: All user stories (US1, US2, US3) are independently functional and verified.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: End-to-end verification, static checks, and cleanup across all stories.

- [x] T024 [P] Run `npm run typecheck` and `npm run lint` in `apps/web` and resolve any issues
- [x] T025 Run `npm run test:unit` in `apps/web` to verify all Go Force and project unit tests pass
- [x] T026 Validate database migration and RPCs against [quickstart.md](file:///C:/Projects/ga-chronicles/specs/018-goty-call-mechanic/quickstart.md) (`npm run supabase:reset` and `npm run test:database` if local Supabase is running)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — `T001`, `T002`, `T003` can run in parallel.
- **Foundational (Phase 2)**: Depends on Phase 1 (`T001`–`T003`); **BLOCKS** all user stories (`T004`–`T006`).
- **User Story 1 (Phase 3 - P1)**: Depends on Phase 2 completion. Delivers MVP pack Call voting & resolution.
- **User Story 2 (Phase 4 - P1)**: Depends on Phase 2 completion (and shares `0020_go-force-goty-call.sql` + `schemas.ts` + `player-session.tsx` with US1, so run sequentially after US1 DB/schema edits if single-developer).
- **User Story 3 (Phase 5 - P2)**: Depends on Phase 2 completion (and consumes reveal/results data produced by US1 & US2).
- **Polish (Phase 6)**: Depends on Phases 3–5 completion.

### Parallel Opportunities

- Phase 1: `T001`, `T002`, `T003` in parallel.
- Phase 2: `T006` can run in parallel with `T005` once `T003` is ready.
- Within US1: `T008` and `T011` can run in parallel with `T007`; `T013` can run in parallel with `T012`.
- Within US2: `T015` can run in parallel with `T014`; `T018` can run in parallel with `T017`.
- Within US3: `T020` can run in parallel with `T019`; `T023` can run in parallel with `T022`.

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 (Setup) and Phase 2 (Foundational DB schema & RLS).
2. Complete Phase 3 (User Story 1 — Pack GOTY Call & close resolution).
3. **STOP and VALIDATE**: Test solo Call success and multi-Call clash in a live pack.

### Incremental Delivery

1. Setup + Foundational → Foundation ready.
2. Add User Story 1 → Pack Calls & Endorsements live (MVP).
3. Add User Story 2 → Final Ballot Calls & combined winner tally.
4. Add User Story 3 → Live reveal banners, Endorsement badges, and full results breakdown.
5. Run Phase 6 checks (`typecheck`, `lint`, `test:unit`, `quickstart.md`).
