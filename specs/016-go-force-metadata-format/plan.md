# Implementation Plan: Go Force Game Metadata Format

**Branch**: `016-go-force-metadata-format` | **Date**: 2026-11-29 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/016-go-force-metadata-format/spec.md`

## Summary

Update the existing Go Force annual-game JSON import so an admin can review and ingest the complete 11-field metadata format. Keep the established admin-only review and confirmation flow, validate the new values on both the review and save paths, and persist the three fields not currently stored (`release_date`, `platforms`, and `youtube_video_trailer`) as typed annual-game data. Show the captured metadata in live player and game-master views and on results pages, including cover art and an accessible trailer link. Preserve duplicate handling, atomic batch writes, manual entry, and active-session snapshots.

## Technical Context

**Language/Version**: TypeScript 5.9, Node.js 24.x

**Primary Dependencies**: Next.js 16, React 19, Zod 4, Supabase JS 2

**Storage**: Supabase PostgreSQL; `go_force_annual_games` and its session-game snapshot records

**Testing**: Vitest unit and integration tests; Playwright end-to-end tests; Supabase database tests

**Target Platform**: Existing responsive Go Force admin, live player/game-master session, and results experiences

**Project Type**: Web application in `apps/web`

**Performance Goals**: Review and ingest 50 valid entries in under 2 minutes, excluding file preparation, as required by SC-001.

**Constraints**: Keep the existing 512 KiB file and 500-record limits, authorization boundary, one-year-per-file rule, case-insensitive duplicate rule, and all-or-nothing persistence behavior. New fields may be empty for games added through the existing manual form, while files using the new ingestion format are validated according to the feature contract. Accept `displayOrder` values from 0 through 10,000. Player voting links must open the validated YouTube destination in a separate browsing context. This is the first production deployment; prelaunch annual-game and session rows are disposable test data and require no backfill or snapshot migration.

**Scale/Scope**: One admin-selected JSON file with up to 500 annual-game records; no external API, background job, or persisted import-history feature.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Code Quality**: Pass. Extend the existing Go Force import domain, action, and admin UI patterns, and keep the import contract documented.
- **II. Testing Standards**: Pass. Plan unit coverage for parsing/validation and persistence actions, with end-to-end coverage for preview, confirmation, errors, and regression behavior.
- **III. User Experience Consistency**: Pass. Keep the existing admin interaction, accessible review table, clear field-level errors, and responsive layout.
- **IV. Security**: Pass. Continue treating upload content as untrusted, revalidate on the server, and require the existing verified Go Force admin session before persistence.
- **V. Performance Requirements**: Pass. Retain bounded upload size and record count; the specified 50-record review target remains the user-visible performance goal.

No constitution gate violations are identified.

## Project Structure

### Documentation (this feature)

```text
specs/016-go-force-metadata-format/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    ├── go-force-game-metadata-import.md
    └── go-force-session-metadata.md
```

### Source Code (repository root)

```text
apps/web/src/features/go-force/
├── annual-game-import.ts       # Parse, validate, normalize, and detect duplicates
├── admin-actions.ts            # Authorized server-side revalidation and batch insert
├── admin-schemas.ts            # Shared annual-game field validation
└── types.ts                    # Annual-game and session snapshot types

apps/web/src/components/go-force/
├── admin-controls.tsx          # Annual-game list and manual form
├── annual-games-import.tsx     # JSON import review table
├── game-details-card.tsx       # Shared session and results game metadata display
├── player-session.tsx          # Player's live selection and finalist views
├── facilitator-session.tsx     # Game master's live selection and result views
└── results-page.tsx            # Published session results

apps/web/tests/unit/go-force/
├── annual-game-import-format.test.ts
├── annual-game-import-validation.test.ts
├── session-queries.test.ts
└── game-details-card.test.tsx

apps/web/tests/e2e/
├── go-force-import-metadata.spec.ts
├── go-force-import-validation.spec.ts
└── go-force-session-metadata.spec.ts

supabase/migrations/
└── [next migration for annual-game and session snapshot metadata]
```

**Structure Decision**: Keep the feature in the existing Go Force web application and feature folder. Add one forward-only Supabase migration for the new persisted and snapshot fields; update existing import logic, admin controls, session queries, shared game-detail card, player/facilitator session views, results view, types, and focused tests in place. Do not add an external endpoint or a new service.

**Initial Data Assumption**: Before the first production Go Force session is created, remove the disposable prelaunch test annual-game and session rows and load the final annual list using the new JSON format. No duplicate-merge flow, historic metadata backfill, or refresh of test-session snapshots is required. Once production sessions are created, their snapshots remain fixed.

## Complexity Tracking

No constitution violations or additional architectural projects require justification.

## Phase 0: Research

See [research.md](./research.md). Existing application rules and constraints resolve the known implementation questions; no unresolved research blockers remain.

## Phase 1: Design & Contracts

- [Data model](./data-model.md): the annual game record, transient file/review state, and session snapshot implications.
- [Import contract](./contracts/go-force-game-metadata-import.md): exact JSON field names, value shapes, validation, duplicate handling, and confirmation behavior.
- [Session metadata contract](./contracts/go-force-session-metadata.md): how captured game details appear in live sessions and results.
- [Quickstart guide](./quickstart.md): runnable validation scenarios for the feature after implementation.

### Post-Design Constitution Check

- **Code Quality**: Pass. The design extends established feature boundaries and documents its user-facing input contract.
- **Testing Standards**: Pass. Each new validation and persistence behavior has corresponding unit, integration, database, or end-to-end coverage in the quickstart matrix.
- **User Experience Consistency**: Pass. Preview and validation remain inside the current admin flow and retain accessible, responsive patterns.
- **Session metadata use**: Pass. On the player's open-voting screen, the shared card places cover art on the left and opens the labeled YouTube link in a new window when clicked. Captured values are reused on game-master and results views; absent optional values use the existing fallback or are omitted.
- **Security**: Pass. Server-side parsing, verified admin authorization, and the existing atomic insert boundary remain required.
- **Performance**: Pass. Input size and record-count bounds remain in place and the 50-record success criterion is retained.

No post-design gate violations are identified.
