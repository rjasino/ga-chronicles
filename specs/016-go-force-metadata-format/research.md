# Research: Go Force Game Metadata Format

## Existing Import and Authorization Flow

- **Decision**: Extend the existing Go Force annual-game import screen and parser. Retain pre-save preview, record-positioned validation findings, duplicate reporting, explicit admin confirmation, verified-session authorization, server-side revalidation, and one atomic batch insert.
- **Rationale**: The repository already implements the desired workflow in `annual-game-import.ts`, `admin-actions.ts`, `admin-controls.tsx`, and the related tests. Reusing it keeps behavior familiar and avoids a second import pathway.
- **Alternatives considered**: A new endpoint or import subsystem was rejected because this is an extension to the current annual-game workflow and does not require an external interface.

## Persisting the New Metadata

- **Decision**: Add typed nullable columns for `release_date` (date), `platforms` (text array), and `youtube_video_trailer` (text) to annual-game records. Add matching nullable snapshot fields for session games and extend the existing snapshot operation for the new values.
- **Rationale**: The existing schema uses explicit typed columns for annual-game metadata. Dedicated columns keep each new value inspectable and consistent with existing query and snapshot patterns. Nullable storage supports games entered through the existing manual form. Because this is the first production deployment, prelaunch annual-game and session rows are disposable test data and can be removed and recreated; no historical backfill or snapshot refresh is needed.
- **Alternatives considered**: Storing the new values in a generic JSON object was rejected because all three fields have stable, known types and belong to the annual-game record. Leaving them only in the transient preview was rejected because successful imports must retain the supplied metadata.

## Value Validation and Existing Limits

- **Decision**: Extend the existing annual-game validation and import normalization to the new fields. Validate dates as real `YYYY-MM-DD` calendar dates, platforms as a list of text values, cover art as an HTTP(S) URL, and nonblank trailer links as YouTube URLs over HTTP(S). Keep existing year, title, eligibility, display-order (0–10,000), developer, publisher, genre, file-size, and record-count rules. New values may be null/empty for games added through the existing manual form.
- **Rationale**: The manual annual-game schema already centralizes rules for existing values; the importer already enforces a 512 KiB and 500-record bound. Reusing the established constraints avoids inconsistent annual records. Production data will be loaded from the full metadata format before creating the first production session.
- **Alternatives considered**: A legacy-row backfill or session snapshot refresh was rejected because the existing rows are prelaunch test data that can be deleted and recreated. Arbitrary URL schemes were rejected for cover art and trailers; trailer links are restricted to YouTube hosts.

## Using Metadata During Go Force Sessions

- **Decision**: Extend the shared game-details card and the player, game-master, finalist, and results views to show session-captured metadata. On the player's open-voting screen, place cover art to the left of the details, show platforms and release date when present, and provide a clearly labeled YouTube link that opens in a new window without embedding or autoplaying a video.
- **Rationale**: The current player, facilitator, and results experiences already share `GameDetailsCard`, and selections/results are built from session-game snapshots. Extending that display path makes imported metadata useful during the live GOTY flow while keeping active and completed sessions consistent with the values captured for them. Opening the trailer separately lets the player check the game while keeping the voting screen available.
- **Alternatives considered**: Showing details only in the admin preview was rejected because the requested use is during GOTY sessions. Loading current annual-game metadata at display time was rejected because annual-list edits should not change an active or completed session's captured details. Embedded autoplaying video was rejected in favor of an explicit user-activated link.

## Duplicate and Persistence Behavior

- **Decision**: Keep case-insensitive, trim-insensitive title matching within a GOTY year; report and skip duplicates without replacing existing records. Recompute duplicates during server-side validation and keep the all-or-nothing insert.
- **Rationale**: This matches the annual-game uniqueness rule and current importer. The database unique constraint remains the final guard if another admin adds a duplicate after preview.
- **Alternatives considered**: Upserting or replacing production annual entries was rejected because the importer remains additive. Prelaunch test entries can be removed before importing the final annual list, so matching-title metadata merge behavior is not required for first deployment.

## Existing Project Choices

- **Decision**: Use the application’s established TypeScript, Next.js, React, Zod, Supabase/PostgreSQL, Vitest, Playwright, and migration conventions.
- **Rationale**: These are the current project dependencies and test boundaries in `apps/web/package.json` and the Go Force feature. No new technology is needed.
- **Alternatives considered**: Adding a new library or service was rejected because existing dependencies cover parsing, validation, UI, storage, and testing.
