# Go Force Game Metadata Format: Validation Guide

## Prerequisites

- Node.js 24.x and dependencies installed for `apps/web`.
- Local Supabase services and environment configured as described by `apps/web/.env.example`.
- A local admin account authorized to manage Go Force.
- The feature migration applied to the local database.

## Local Setup

From the repository root:

```powershell
npm --prefix apps/web run supabase:start
npm --prefix apps/web run supabase:reset
npm --prefix apps/web run dev
```

The accepted format and field constraints are defined in [the import contract](./contracts/go-force-game-metadata-import.md).

## Automated Validation

Run after implementation from the repository root:

```powershell
npm --prefix apps/web run test:unit
npm --prefix apps/web run test:database
npm --prefix apps/web run test:e2e
npm --prefix apps/web run typecheck
npm --prefix apps/web run lint
```

Expected coverage includes all 11 field names and types, calendar-date validation, platform array validation, optional blank links, malformed input, per-field preview errors, duplicates, server authorization, atomic persistence, and preservation of session snapshots.

## Admin Scenarios

### First Production Data Preparation

The existing annual-game entries and Go Force sessions are prelaunch test data. Before the first production session is created, remove those test rows, import the final annual list with the complete metadata format, and then create new sessions. The feature does not backfill old annual rows or refresh old session snapshots.

1. **Valid new-format file**: Import at least 50 valid records for one year. Review all 11 metadata fields, confirm, and verify each supplied value appears in the annual list and the completion count is correct.
2. **Field validation**: Try a missing field, invalid date, non-array platforms, blank platform item, unsupported eligibility value, negative or above-range display order, malformed cover URL, and a non-YouTube trailer URL. Each error should name its record and field, prevent confirmation, and leave the annual list unchanged. Confirm display order zero is accepted.
3. **Optional links**: Import records with blank cover-art and trailer values. Confirm the records are accepted and the saved optional values remain empty.
4. **Malformed and bounded files**: Try invalid JSON, an object instead of an array, an empty array, a file larger than 512 KiB, and more than 500 records. Each attempt should produce clear feedback and save no entries.
5. **Duplicates**: Include case/whitespace variants of a title already in the file and an existing annual title. Confirm duplicates are reported and skipped while existing metadata is preserved.
6. **Cancel and write failure**: Cancel the review, then separately simulate a failed batch insert. Neither flow should change the annual list or leave partial records.
7. **Open-voting session display**: Start a Go Force session using an annual game with cover art, platforms, release date, and a YouTube trailer URL. On the player's open-voting screen, confirm cover art appears on the left of the game details and the platforms and release date appear when present. Click the YouTube link and confirm it opens in a new window. Verify the game-master selection view and completed results use the same captured metadata and missing cover art uses the fallback.
8. **Session snapshot isolation**: After a session has started, import another annual game for that year. Confirm the active session keeps its original game list and captured details.
9. **Manual form and accessibility**: Add an individual game after import; verify the existing manual form works and the import review and session metadata cards remain usable with keyboard navigation and at narrow and wide viewport sizes.

## Validation Record

Automated checks run after implementation (`apps/web`):
- `npm --prefix apps/web run test:unit`: Passed (60 test files, 333 tests passed).
- `npm --prefix apps/web run lint`: Passed (exit code 0).
- `npm --prefix apps/web run typecheck`: Passed (exit code 0).
- `npm --prefix apps/web run test:database` and `npm --prefix apps/web run test:e2e`: Not executed in this environment because Docker Desktop / local Supabase is not running (`supabase status` failed to connect to Docker daemon). Run both once local Supabase is started with `npm --prefix apps/web run supabase:start`.
