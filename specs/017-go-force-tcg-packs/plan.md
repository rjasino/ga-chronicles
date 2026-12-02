# Implementation Plan: Go Force v2 TCG Pack Selection

**Branch**: `017-go-force-tcg-packs` | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from [spec.md](./spec.md)

## Summary

Replace Go Force's 85-spin single-game roulette and Wheel of Names dependency with a live, shared **TCG booster-pack** elimination flow using built-in server CSPRNG (`node:crypto`) shuffling, configurable per-round pack sizes (default `10 / 5 / 2`) and `go` budgets (default `3 / 2 / 1`), open self-join for signed-in users, self-service `Active / Away` status that drives pack auto-close and excludes absent players from completion blocking, removal of the 80% global threshold, spectator-friendly live web viewing with muteable Web Audio cues, clean TCG cards with a quick-inspect modal, and pack-by-pack round history on the published results page while keeping legacy selection-based sessions readable.

## Technical Context

**Language/Version**: TypeScript 5.9; Node.js >=24 and <25.

**Primary Dependencies**: Next.js 16.4, React 19, `@supabase/ssr` 0.6, `@supabase/supabase-js` 2.57, Zod 4, Tailwind CSS 4.3 (no new npm dependencies or external services; remove Wheel of Names client/API key usage).

**Storage**: Supabase Postgres 17; extend `go_force_page_settings`, `go_force_sessions`, and `go_force_rounds`, and add `go_force_packs`, `go_force_pack_cards`, `go_force_pack_votes`, and `go_force_pack_lock_ins` while preserving legacy `go_force_selections` / `go_force_game_votes` read compatibility.

**Testing**: Vitest 5 (`npm run test:unit`) for rules, shuffling, queries, actions, and TCG UI components; pgTAP (`npm run test:database`) for RLS privacy, self-join, Active/Away auto-close, pack transactions, and legacy compatibility; Playwright + axe-core (`npm run test:e2e`, `npm run test:a11y`) for end-to-end live packs, spectator/self-join, realtime updates, and accessibility.

**Target Platform**: Responsive web application (desktop stream/facilitator layout and desktop/mobile player & spectator screens, supporting light/dark themes and `prefers-reduced-motion`).

**Project Type**: Monorepo web application (`apps/web`) with Supabase Postgres and Realtime (`supabase/`).

**Performance Goals**: Live updates (pack opened, lock-in count, pack closed, self-join, Active/Away toggle) appear on connected participant and spectator screens within 2 seconds; server pack opening completes without external API network latency.

**Constraints**:
- Enforce strict open-pack vote privacy in Postgres RLS and server queries: individual `go` choices remain hidden from facilitators, other players, and spectators until the pack closes (`closed_at is not null`).
- Keep Realtime Broadcast payloads limited to `{ sessionId }` change signals; clients re-fetch authorized views.
- Preserve the 64-participant cap per session and one active session per GOTY year.
- Remove Wheel of Names API calls (`wheel-of-names-client.ts`) and wheel fallback UI/queues cleanly.
- Before modifying Next.js application code, consult relevant installed documentation under `apps/web/node_modules/next/dist/docs/` per `apps/web/AGENTS.md`.

**Scale/Scope**: One active Go Force session per GOTY year, up to 64 participants, ~85+ eligible games in Round 1 across 3 rounds + Final Ballot, plus standalone `/go-force/results/[sessionId]` compatibility for legacy sessions.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Plan evidence |
|---|---|---|
| I. Code Quality | PASS | Follow existing `features/go-force/` and `components/go-force/` modular structure; extract pure shuffling, quota, and pack-completion helpers; remove obsolete Wheel of Names code cleanly. |
| II. Testing Standards | PASS | Add/update Vitest unit tests for pack rules, shuffle, actions, and TCG components; pgTAP tests for pack RPCs, RLS privacy, self-join, and Active/Away auto-close; Playwright E2E + axe-core accessibility tests. |
| III. User Experience Consistency | PASS | Reuse `globals.css` design tokens, semantic light/dark surfaces, accessible color+text labels (`VoteChoiceLabel` patterns), keyboard-accessible inspect modal, and `prefers-reduced-motion` safeguards. |
| IV. Security | PASS | Keep all session/pack mutations in `SECURITY DEFINER` RPCs with explicit `auth.uid()` checks; enforce strict RLS privacy on open-pack `go_force_pack_votes`; validate trailer URLs safely (existing `safeYouTubeUrl` allowlist). |
| V. Performance Requirements | PASS | Eliminate external Wheel of Names HTTP round-trips in favor of local `node:crypto` CSPRNG; reuse existing private Realtime broadcast signal and lightweight Web Audio synthesis with zero extra media assets. |

## Project Structure

### Documentation (this feature)

```text
specs/017-go-force-tcg-packs/
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── go-force-tcg-packs.md
└── tasks.md             # Created by /speckit.tasks (not /speckit-plan)
```

### Source Code (repository root)

```text
apps/web/
├── src/
│   ├── app/
│   │   ├── go-force/
│   │   │   ├── page.tsx                              # Public Go Force landing + active session self-join/spectate CTA
│   │   │   ├── session/[sessionId]/page.tsx          # Player & spectator live pack view
│   │   │   └── results/[sessionId]/page.tsx          # Published pack-by-pack + legacy results
│   │   └── admin/go-force/
│   │       ├── page.tsx                              # Admin pack/budget defaults + session create overrides
│   │       └── sessions/[sessionId]/page.tsx         # Facilitator / stream screen
│   ├── components/go-force/
│   │   ├── admin-controls.tsx                        # Pack size, Go limit, timer, & self-join defaults/overrides
│   │   ├── facilitator-session.tsx                   # Pack opener, 1-by-1 presenter toggle, lock-in counter, Active/Away controls
│   │   ├── player-session.tsx                        # Spectator banner, Self-Join, Active/Away toggle, pack Go picker & Lock In
│   │   ├── tcg-pack-stage.tsx                        # Sealed pack rip + staggered 3D card-flip stage (reduced-motion safe)
│   │   ├── tcg-game-card.tsx                         # Compact TCG card face (art, title, genre, date, dev, inspect trigger)
│   │   ├── game-inspect-modal.tsx                    # Full game metadata & safe YouTube trailer modal
│   │   ├── pack-sound-cues.tsx                       # Muteable Web Audio transition chimes
│   │   ├── round-advancement-card.tsx                # Advancing games summary across packs
│   │   └── results-page.tsx                          # Pack-by-pack round history + legacy selection fallback
│   ├── features/go-force/
│   │   ├── access.ts                                 # Spectator, self-join, active-voter, and facilitator guards
│   │   ├── admin-actions.ts                          # Save pack/Go/timer defaults
│   │   ├── admin-queries.ts                          # Load settings & session lists
│   │   ├── admin-schemas.ts                          # Zod schemas for pack sizes, Go limits, session creation overrides
│   │   ├── ballot-actions.ts                         # Final ballot submit & close (no 80% gate)
│   │   ├── game-actions.ts                           # CSPRNG pack draw, pack vote lock-in/unlock, pack close/expire
│   │   ├── pack-shuffle.ts                           # Pure node:crypto Fisher-Yates pack drawer
│   │   ├── player-go-vote-quotas.ts                  # Round Go budget tracking across packs
│   │   ├── results-queries.ts                        # Pack-by-pack & legacy results queries
│   │   ├── round-advancement-summary.ts              # Derived advancing pool from closed packs/selections
│   │   ├── rules.ts                                  # Configurable pack/Go rules (no 80% threshold)
│   │   ├── schemas.ts                                # Pack selection & Active/Away form schemas
│   │   ├── session-actions.ts                        # Create (with overrides), self-join, self-join toggle, Active/Away toggle
│   │   ├── session-queries.ts                        # Spectator, player, and facilitator pack-aware views
│   │   └── types.ts                                  # Pack, PackCard, PackVote, LockIn, SessionMode, updated settings types
│   │   # Remove: wheel-of-names-client.ts, wheel-animation.ts (and roulette-reveal.tsx)
│   └── lib/env.ts                                    # Remove obsolete Wheel of Names env helpers if unused elsewhere
└── tests/
    ├── unit/go-force/                                # Updated/new Vitest suites for rules, shuffle, actions, & TCG UI
    └── e2e/                                          # Updated/new Playwright + axe-core live pack, self-join, Active/Away specs

supabase/
├── migrations/
│   └── 0019_go-force-tcg-packs.sql                   # Schema, RLS privacy, self-join, Active/Away auto-close, pack RPCs
└── tests/database/
    └── go-force-tcg-packs.test.sql                   # pgTAP suite for pack draws, privacy RLS, self-join, Active/Away, & completion
```

**Structure Decision**: Evolve the existing `apps/web` Go Force feature modules and Supabase migration chain (`0019_go-force-tcg-packs.sql`). Remove Wheel of Names code and fallback queues rather than keeping dead code, while retaining read-only support for legacy `'selections'` sessions on the results page.

## Complexity Tracking

None. All additions fit within the existing Next.js + Supabase architecture with zero new external dependencies.

## Phase 0: Outline & Research

See [research.md](./research.md). Resolves:
1. Built-in `node:crypto` CSPRNG Fisher-Yates draw vs. external randomness APIs, plus clean removal of Wheel of Names.
2. Coexistence strategy (`session_mode = 'packs' | 'selections'`) preserving legacy published results.
3. Open self-join & spectator RLS rules keeping open-pack votes strictly private (`participant_account_id = auth.uid()`).
4. Explicit `go_force_pack_lock_ins` + Active/Away auto-close transactions and removal of the 80% global threshold.
5. Global defaults (`10/5/2` packs, `3/2/1` `go`, manual/auto-close timers) with per-session overrides.
6. Pure CSS 3D card-flip presentation, 1-by-1 R2/R3 presenter toggle, compact card face + inspect modal, and Web Audio cues.

## Phase 1: Design & Contracts

- [data-model.md](./data-model.md) defines updated settings/session/round columns, new pack/card/vote/lock-in tables, and session/pack state machines.
- [contracts/go-force-tcg-packs.md](./contracts/go-force-tcg-packs.md) defines Postgres RPC contracts, Next.js server actions, RLS/Realtime privacy contracts, and TCG UI component contracts.
- [quickstart.md](./quickstart.md) documents local setup and end-to-end validation scenarios across unit, pgTAP database, Playwright browser, and accessibility tests.

## Constitution Check (Post-Design)

| Principle | Status | Post-Design Verification |
|---|---|---|
| I. Code Quality | PASS | Pack logic isolated cleanly in `pack-shuffle.ts`, `rules.ts`, and `game-actions.ts`; legacy selection paths isolated for results reading only. |
| II. Testing Standards | PASS | Full test plan across Vitest, pgTAP (`go-force-tcg-packs.test.sql`), Playwright E2E, and axe-core defined in `quickstart.md`. |
| III. User Experience Consistency | PASS | Inspect modal prevents 10-card clutter; `prefers-reduced-motion` skips flip/rip motion; muteable Web Audio cues and semantic badges work without color alone or Discord. |
| IV. Security | PASS | Verified open-pack `go_force_pack_votes` RLS never leaks other players' choices to facilitators or spectators before `closed_at`; all mutations remain in `SECURITY DEFINER` RPCs. |
| V. Performance Requirements | PASS | Server pack opens require zero external HTTP calls; lock-in/auto-close runs in a single Postgres transaction; Realtime sends signal-only `{ sessionId }` payloads. |
