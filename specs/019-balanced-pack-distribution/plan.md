# Implementation Plan: Balanced Pack Distribution

**Branch**: `019-balanced-pack-distribution` | **Date**: 2026-12-06 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from [spec.md](./spec.md)

## Summary

Change how Go Force draws packs so a configurable set of games (default: the six award nominees, pre-flagged in the database) never shares a pack: a pack holds **at most one** balanced game, and which pack each balanced game lands in is uniformly random. Admins manage the balanced set directly via a **Balanced** checkbox toggle on each row of the **Annual games** admin table (and in Add/Edit game forms). When a session starts, each eligible game's `balanced_pack` flag is snapshotted onto `go_force_session_games.balanced_pack_snapshot`; when no games are flagged, balancing is disabled with no fallback to any hardcoded title list. When a round has more undrawn balanced games than regular packs left (typically Rounds 2 and 3), trailing single-card packs are flagged **extra packs**, where every Active voter holding an unused GOTY Call has it applied automatically if at least one player put a Go vote on that game (otherwise void).

Work splits into (1) a pure, tested draw function in `pack-shuffle.ts` driven by `isBalanced` flags, (2) a Supabase migration (`0022_go-force-balanced-packs.sql`) adding `balanced_pack`, `balanced_pack_snapshot`, `is_extra_pack`, and updating `go_force_start_session`, `go_force_open_pack`, `_go_force_close_pack_internal`, and `go_force_submit_pack_selection`, and (3) admin UI checkbox controls plus player/results extra-pack UI handling.

## Technical Context

**Language/Version**: TypeScript 5.9; Node.js >=24 and <25; PostgreSQL 17 (PL/pgSQL).

**Primary Dependencies**: Existing only (`node:crypto` `randomInt`, Next.js 16.4, React 19, Supabase, Zod 4). No new dependencies.

**Storage**: Supabase Postgres. New migration `0022_go-force-balanced-packs.sql`:
- Add `go_force_annual_games.balanced_pack boolean not null default false` (pre-seeded `true` for the six default nominees).
- Add `go_force_session_games.balanced_pack_snapshot boolean not null default false` (copied in `go_force_start_session`).
- Add `go_force_packs.is_extra_pack boolean not null default false`.
- Replace `go_force_start_session`, `go_force_open_pack`, `_go_force_close_pack_internal`, and `go_force_submit_pack_selection`.

**Testing**: Vitest (`npm run test:unit`) for draw rules, Monte-Carlo evenness, admin checkbox toggle, and game actions; pgTAP (`npm run test:database`) for variable pack size, extra-pack GOTY resolution, and snapshot behavior; existing Playwright/axe suites re-run for regression.

**Target Platform**: Responsive Next.js web app plus Supabase.

**Project Type**: Monorepo web application (`apps/web`, `supabase/`).

**Performance Goals**: Pack open stays a single draw plus one RPC; O(n) over ~85 games; extra-pack close adds one aggregate query; toggling a checkbox is a single-row update.

**Constraints**:
- Keep CSPRNG (`randomInt`) randomness; no seeded or predictable order.
- A pack never has two balanced games; packs stay duplicate-free.
- Every game in the round is drawn before the round can complete.
- No flagged games = balancing disabled (current fully random behavior, no fallback to a hardcoded title list).
- Normal packs keep the existing GOTY clash rules (spec 018) unchanged.
- Before editing Next.js code, consult `apps/web/node_modules/next/dist/docs/` per `apps/web/AGENTS.md`.

**Scale/Scope**: ~85 games in Round 1 (packs of 10), fewer in Rounds 2 (5) and 3 (2); up to 64 participants; a handful of balanced games.

## Constitution Check

| Principle | Status | Evidence |
|-----------|--------|----------|
| I. Code Quality | Pass | Pure draw function, documented; focused admin action and migration. |
| II. Testing | Pass | Unit, simulation, admin UI, and pgTAP tests listed above. |
| III. UX Consistency | Pass | Reuses existing `Checkbox` component in Annual games table; extra pack reuses pack UI with label and hidden Call picker. |
| IV. Security | Pass | Admin toggle gated by `canManageGoForce`; pack RPCs facilitator-only with `security definer`; vote privacy unchanged. |
| V. Performance | Pass | No external calls; negligible added cost. |

Post-design re-check: still passes.

## Project Structure

### Documentation (this feature)

```text
specs/019-balanced-pack-distribution/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/balanced-draw.md
└── checklists/requirements.md
```

### Source Code

```text
apps/web/src/features/go-force/
├── balanced-games.config.ts   # default title constants & pure normalization helpers
├── pack-shuffle.ts            # drawBalancedPack (pure, supports isBalanced flags)
├── game-actions.ts            # pass balanced_pack_snapshot flags (no fallback)
├── admin-schemas.ts           # balancedPack field on annualGameInputSchema
├── admin-actions.ts           # setAnnualGameBalanced + saveAnnualGame balanced_pack
├── types.ts                   # balanced_pack, balanced_pack_snapshot, is_extra_pack / isExtraPack
└── session-queries.ts         # map isExtraPack on PackWithCards
apps/web/src/components/go-force/
├── admin-controls.tsx         # Balanced checkbox column + Add/Edit form checkboxes
├── player-session.tsx         # hide Call picker + label in extra pack
├── tcg-pack-stage.tsx         # "Extra pack" label + reveal status
└── results-page.tsx           # Extra pack label + void status
apps/web/tests/unit/go-force/
├── pack-shuffle.test.ts       # draw rules, simulation, isBalanced flag tests
├── balanced-games.test.ts     # normalization/config helper tests
└── admin-controls.test.tsx    # Balanced checkbox toggle test
supabase/migrations/0022_go-force-balanced-packs.sql
supabase/tests/database/go-force-balanced-packs.test.sql
```

**Structure Decision**: Persist balanced selection per annual game and snapshot it per session at start; keep the draw algorithm pure in `pack-shuffle.ts` and extra-pack GOTY resolution atomic in Postgres.

## Complexity Tracking

No constitution violations.
