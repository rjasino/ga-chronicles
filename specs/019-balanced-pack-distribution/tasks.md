# Tasks: Balanced Pack Distribution

**Input**: Design documents from `/specs/019-balanced-pack-distribution/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/balanced-draw.md, quickstart.md

**Tests**: Included (constitution Principle II requires unit/integration coverage).

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 Read the Next.js docs under `apps/web/node_modules/next/dist/docs/` relevant to server actions, per `apps/web/AGENTS.md`, before editing app code
- [X] T002 [P] Review existing `apps/web/src/features/go-force/pack-shuffle.ts`, `game-actions.ts`, and migrations `supabase/migrations/0019_go-force-tcg-packs.sql`, `0020_go-force-goty-call.sql`, `0021_go-force-goty-call-access-and-unlock.sql` to confirm the integration points in [plan.md](./plan.md)

---

## Phase 2: Foundational (Blocking Prerequisites)

- [X] T003 Create `apps/web/src/features/go-force/balanced-games.config.ts` exporting `BALANCED_GAME_TITLES` with the six default titles (FR-002); `titles` follows data-model.md `BalancedGameConfig.titles`
- [X] T004 [P] Add `isExtraPack` to the pack type in `apps/web/src/features/go-force/types.ts` and select `is_extra_pack` in `apps/web/src/features/go-force/session-queries.ts` (data-model.md `go_force_packs.is_extra_pack`)
- [X] T005 Create migration `supabase/migrations/0022_go-force-balanced-packs.sql` adding `go_force_packs.is_extra_pack boolean not null default false` (data-model.md `go_force_packs.is_extra_pack`)

**Checkpoint**: Config, types, and column exist.

---

## Phase 3: User Story 1 - Featured nominees appear evenly across packs (Priority: P1) 🎯 MVP

**Goal**: No pack holds two listed games; position is uniformly random; leftover listed games get extra packs so every game is drawn; extra-pack GOTY Calls resolve automatically.

**Independent Test**: Run the Monte-Carlo simulation (quickstart.md steps 2-4): 0 packs with two listed games, uniform position, all games drawn, extra-pack GOTY rules hold.

### Tests for User Story 1

- [X] T006 [P] [US1] Add draw-rule tests to `apps/web/tests/unit/go-force/pack-shuffle.test.ts`: at most one listed game per pack, unique IDs, size `1..min(packSize, remaining)`, empty list equals current behavior, `isExtraPack` only when only listed games remain
- [X] T007 [P] [US1] Add simulation tests in `apps/web/tests/unit/go-force/pack-shuffle.test.ts`: 1,000 Round 1 rounds with 0 shared packs and position within 5% of uniform (SC-001); small Round 2/3 rounds where listed games outnumber packs still draw every game (SC-005)
- [X] T008 [P] [US1] Add pgTAP tests in `supabase/tests/database/go-force-balanced-packs.test.sql`: `go_force_open_pack` accepts short packs, rejects multi-card extra packs, persists `go_force_packs.is_extra_pack`
- [X] T009 [P] [US1] Add pgTAP tests in `supabase/tests/database/go-force-balanced-packs.test.sql`: extra pack with a go vote applies all Active holders' Calls and endorses; with no go vote outcome is `void` and tokens are kept; normal-pack clash unchanged (FR-003c, FR-003d)

### Implementation for User Story 1

- [X] T010 [US1] Implement pure `drawBalancedPack(pool, packSize, balancedTitles)` in `apps/web/src/features/go-force/pack-shuffle.ts` per [contracts/balanced-draw.md](./contracts/balanced-draw.md), using `shuffleWithRandomInt` and inclusion probability `min(1, L / P)`
- [X] T011 [US1] In `supabase/migrations/0022_go-force-balanced-packs.sql` replace `go_force_open_pack` to accept `1..least(pack_size, remaining)` cards and an `is_extra_pack` parameter (extra requires exactly one card), persisting `go_force_packs.is_extra_pack` and returning `isExtraPack`
- [X] T012 [US1] In `supabase/migrations/0022_go-force-balanced-packs.sql` replace `_go_force_close_pack_internal` with an extra-pack branch: apply all Active holders' Calls as succeeded plus endorsements if any go vote exists on the card, else outcome `void`; skip clash logic; keep normal-pack behavior unchanged
- [X] T013 [US1] Update `openGoForcePack` in `apps/web/src/features/go-force/game-actions.ts` to call `drawBalancedPack` with remaining games' titles and `BALANCED_GAME_TITLES`, and pass `is_extra_pack` to the RPC
- [X] T014 [US1] Make `go_force_submit_pack_selection` ignore any Call for an extra pack in `supabase/migrations/0022_go-force-balanced-packs.sql`
- [X] T015 [P] [US1] Label extra packs and show the automatic-Call note in `apps/web/src/components/go-force/tcg-pack-stage.tsx`; hide the manual Call control in `apps/web/src/components/go-force/player-session.tsx`
- [X] T016 [US1] Show applied or void extra-pack Call outcome in the pack reveal (`apps/web/src/components/go-force/player-session.tsx`) and results history (`apps/web/src/components/go-force/results-page.tsx`)

**Checkpoint**: US1 independently testable and shippable with the default list.

---

## Phase 4: User Story 2 - Host maintains the balanced list (Priority: P2)

**Goal**: Host edits one config list; names are matched tolerantly; bad entries are reported without breaking pack opening.

**Independent Test**: Add a seventh title and rerun the simulation; it is separated like the others (quickstart.md step 5).

### Tests for User Story 2

- [X] T017 [P] [US2] Create `apps/web/tests/unit/go-force/balanced-games.test.ts`: case-insensitive, trimmed, whitespace-collapsed matching; duplicate entries counted once; empty list disables balancing; added/removed title takes effect

### Implementation for User Story 2

- [X] T018 [US2] Add `resolveBalancedGameIds(pool, titles)` with title normalization and de-duplication (data-model.md `BalancedGameConfig.titles`) in `apps/web/src/features/go-force/balanced-games.config.ts`
- [X] T019 [US2] Log configured titles that match no eligible game via the existing developer error logging (see `apps/web/src/features/go-force/action-failures.ts`) without blocking pack opening (FR-008)
- [X] T020 [US2] Use `resolveBalancedGameIds` in `drawBalancedPack` call path in `apps/web/src/features/go-force/game-actions.ts`

**Checkpoint**: US1 and US2 both work.

---

## Phase 5: Polish & Cross-Cutting Concerns

- [X] T021 [P] Document how to edit the balanced list in `specs/019-balanced-pack-distribution/quickstart.md` if steps changed
- [X] T022 Run `npm run test:unit`, `npm run test:database`, `npm run test:e2e`, `npm run test:a11y` in `apps/web` and fix regressions
- [ ] T023 Run through quickstart.md manual validation in a live session

---

## Dependencies & Execution Order

- Phase 1 -> Phase 2 -> US1 (Phase 3) -> US2 (Phase 4) -> Polish.
- T005 precedes T011, T012, T014 (same migration file, apply sequentially).
- T010 precedes T013; T011 and T012 precede T013 and T009 passing.
- US2 depends on T003 and T010 but is testable on its own pure functions (T017, T018).

## Parallel Opportunities

- T004 with T003/T005. T006-T009 together (different files/areas). T015 alongside T013. T017 alongside US1 tests.

## Implementation Strategy

- MVP: Phases 1-3 (US1) with the default six titles, covering separation, extra packs, and extra-pack GOTY rules.
- Then add US2 tolerant matching and logging, then polish and run the full suites.

---

## Phase 6: Convergence

- [X] T024 Run `npm run test:database` (including `supabase/tests/database/go-force-balanced-packs.test.sql`), `npm run test:e2e`, and `npm run test:a11y` against a running local Supabase instance per Constitution II (partial)
- [X] T025 Reconcile `openGoForcePack` in `apps/web/src/features/go-force/game-actions.ts` with `FR-008` / `plan.md` (either restore `BALANCED_GAME_TITLES` + `reportFailure` logging or update `spec.md`/`plan.md` to reflect `balanced_pack_snapshot` as the source of truth) per FR-008 (contradicts)
- [X] T026 Review and document (or remove) the `go_force_annual_games.balanced_pack` / `go_force_session_games.balanced_pack_snapshot` admin-table toggle in `apps/web/src/components/go-force/admin-controls.tsx`, `admin-actions.ts`, `admin-schemas.ts`, and `supabase/migrations/0022_go-force-balanced-packs.sql` per plan: Project Structure (unrequested)
- [X] T027 Tighten or document the statistical tolerance in `apps/web/tests/unit/go-force/pack-shuffle.test.ts` (`<= 0.15` over 5,000 rounds vs 5% target) per SC-001 (partial)
