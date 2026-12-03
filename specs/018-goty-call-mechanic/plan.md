# Implementation Plan: Go Force GOTY Call Mechanic

**Branch**: `018-goty-call-mechanic` | **Date**: 2026-12-03 | **Spec**: [spec.md](file:///C:/Projects/ga-chronicles/specs/018-goty-call-mechanic/spec.md)

**Input**: Feature specification from `/specs/018-goty-call-mechanic/spec.md`

## Summary

Add the once-per-session **GOTY Call** wager mechanic to Go Force v2 TCG Pack sessions (`session_mode = 'packs'`). Each joined voter starts with one unused GOTY Call token and may secretly attach a Call to a `Go`-voted card in an open pack (or any finalist in the Final Ballot). On pack or Final Ballot close, Calls resolve atomically in PostgreSQL: a lone Call succeeds, spends the caller's token, and grants one persistent **GOTY Endorsement** (+1 Final Ballot bonus point if the game reaches the finale), while two or more Calls in the same pack/ballot clash, cancel out, and refund all tokens. Live views, card badges, reveal history, and the published results page surface Call outcomes and separate ordinary vs. Endorsement tallies.

## Technical Context

**Language/Version**: TypeScript 5.9 (`apps/web`), SQL / PL/pgSQL (PostgreSQL via Supabase CLI `2.122.0`), Node.js 24  
**Primary Dependencies**: Next.js 16.4 (App Router, Server Actions), React 19.1, `@supabase/ssr` / `@supabase/supabase-js`, Zod 4.6, Tailwind CSS 4.3  
**Storage**: Supabase PostgreSQL (`supabase/migrations/0020_go-force-goty-call.sql`) with Row Level Security (RLS) and `SECURITY DEFINER` RPCs  
**Testing**: Vitest 5.0 (`pnpm --filter game-ako-chronicles-web test:unit` / `npm run test:unit`), Supabase DB tests (`supabase test db`), Playwright (`test:e2e`), TypeScript (`npm run typecheck`), ESLint (`npm run lint`)  
**Target Platform**: Web application (desktop & mobile browsers, Vercel / Node.js SSR)  
**Project Type**: Monorepo web application (`apps/web` + `supabase/`)  
**Performance Goals**: Atomic pack/ballot close resolution within single DB transaction (<100ms); live Realtime broadcast update propagation to voters and spectators  
**Constraints**: Secret Call submissions MUST NOT be readable by other voters or spectators before pack/ballot close (enforced via RLS + server queries); idempotent under reconnects and concurrent close triggers; full backwards compatibility with legacy `selections` sessions and existing `017-go-force-tcg-packs` sessions  
**Scale/Scope**: ~5–20 concurrent voters per live GOTY session, up to ~100 games per session, 1 token per participant per session

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | How This Feature Complies |
|---|---|---|
| **I. Code Quality** | Pass | Pure domain rules in `rules.ts`, Zod schemas in `schemas.ts`, server actions/queries in `features/go-force/`, and modular UI components following existing `017-go-force-tcg-packs` patterns. |
| **II. Testing Standards** | Pass | Unit tests for Call rules, Zod validation, pack/ballot server actions, session/results queries, and UI components in `apps/web/tests/unit/go-force/`, plus SQL/migration verification. |
| **III. User Experience Consistency** | Pass | Integrates directly into existing `TcgPackStage`, `TcgGameCard`, `PlayerSession`, `FacilitatorSession`, and `ResultsPage` using established Tailwind tokens and accessible controls. |
| **IV. Security** | Pass | Secret Calls protected at the database layer via RLS (`caller_account_id = auth.uid()` while open; public/participant-visible only after pack/ballot closes) and validated server-side inside `SECURITY DEFINER` RPCs with `auth.uid()` checks. |
| **V. Performance Requirements** | Pass | Call resolution executes inside existing `FOR UPDATE` close transactions (`_go_force_close_pack_internal` and `_go_force_close_final_ballot_internal`) with indexed lookups and zero extra round trips. |

*Post-Phase 1 Re-check*: All 5 principles remain satisfied after data model and contract design. No constitution violations or exceptions required.

## Project Structure

### Documentation (this feature)

```text
specs/018-goty-call-mechanic/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
│   └── go-force-goty-call-api.md
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
supabase/
└── migrations/
    └── 0020_go-force-goty-call.sql    # New tables/columns, RLS, updated close/submit RPCs

apps/web/src/
├── features/go-force/
│   ├── types.ts                       # GOTY Call, Endorsement, and tally breakdown types
│   ├── rules.ts                       # Pure Call resolution & combined tally helpers
│   ├── schemas.ts                     # Zod validation for pack & final-ballot Call fields
│   ├── messages.ts                    # Domain error messages for GOTY Call failures
│   ├── game-actions.ts                # Pass optional gotyCallGameId in pack vote submission
│   ├── ballot-actions.ts              # Pass optional gotyCallGameId in final ballot submission
│   ├── session-queries.ts             # Load token state, active Call, Endorsements, reveal history
│   └── results-queries.ts             # Load separate ordinary/endorsement/combined tallies & Call history
└── components/go-force/
    ├── tcg-game-card.tsx              # Show Endorsement badge & GOTY Call toggle on Go cards
    ├── tcg-pack-stage.tsx             # Pack Call indicator & pack-close Call reveal banner
    ├── player-session.tsx             # Token badge, pack Call state, Final Ballot Call selector
    ├── facilitator-session.tsx        # Live Call reveal summary for GM/spectators
    └── results-page.tsx               # Separate ordinary/endorsement/combined tally & Call history

apps/web/tests/unit/go-force/
├── rules.test.ts                      # Unit tests for Call resolution & tie-preserving tallies
├── schemas.test.ts                    # Validation tests for Call inputs
├── game-actions.test.ts               # Pack Call submission & unlock tests
├── ballot-actions.test.ts             # Final Ballot Call submission tests
├── session-queries.test.ts            # Visibility/secrecy & Endorsement mapping tests
└── results-page.test.tsx              # Results breakdown & Call history rendering tests
```

**Structure Decision**: Extends the existing `apps/web/src/features/go-force/` + `apps/web/src/components/go-force/` + `supabase/migrations/` layout established in `017-go-force-tcg-packs`.

## Complexity Tracking

> No Constitution Check violations; table intentionally omitted.
