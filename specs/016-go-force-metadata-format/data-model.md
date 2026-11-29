# Data Model: Go Force Game Metadata Format

## Scope

The feature expands the existing annual-game record and transient import preview, then uses the captured metadata in player and game-master session views and published results. It stores the new metadata with each annual game and carries it into session-game snapshots so a started session retains the game details it captured. Import files and review state remain transient; no import batch/history record is added.

## Entities

### Go Force Annual Game (existing, extended)

Represents a game considered for one GOTY year.

- **Fields**:
  - `title`: required text, trimmed, 1–200 characters.
  - `gotyYear`: required whole number, 2000–2100.
  - `eligibilityState`: `eligible` or `ineligible`.
  - `displayOrder`: required imported whole number from 0 through 10,000 inclusive; existing manual entries continue to follow the same range.
  - `genre`, `developer`, `publisher`: existing optional text fields.
  - `platforms`: optional stored list of platform names; legacy/manual entries may have no values.
  - `release_date`: optional stored calendar date; legacy/manual entries may have no value.
  - `cover_art`: optional HTTP(S) artwork link, mapped to the existing `cover_art_url` value.
  - `youtube_video_trailer`: optional HTTP(S) YouTube video link (`youtube.com` or `youtu.be`).
- **Validation**: Imported values follow the exact types and constraints in [the import contract](./contracts/go-force-game-metadata-import.md). Existing annual-game validation remains in force. The prelaunch test dataset may be deleted and recreated; missing new values are allowed for games added through the existing manual form.
- **Uniqueness**: Title is unique within a GOTY year after trimming and case folding. Duplicate imports do not overwrite the existing record.
- **Relationships**: A started session can snapshot the annual-game metadata values it uses. Later annual-list changes do not rewrite that snapshot.

### Game Metadata File (transient)

Represents the JSON array selected by an authorized admin.

- **Fields**: `fileBytes` (file size in bytes), `records` (parsed record array), and `gotyYear` (the shared year derived from records).
- **Shape**: A non-empty array of record objects using the 11 exact field names defined by the user and listed in the import contract.
- **Validation**: Root must be valid JSON and an array. The established 512 KiB and 500-record limits remain. All valid records in a file must use one GOTY year. Invalid record fields are identified by position and name.
- **Lifecycle**: Selected → parsed and reviewed → confirmed or cancelled. No annual-game data changes before confirmation.

### Import Review (transient)

Represents the pre-save presentation of parsed game records.

- **Fields**: `records` (parsed metadata rows), `invalidRecords` (record and field findings), `duplicateRecords` (duplicate positions/reasons), `addCount`, and `skipCount`.
- **Validation**: Confirmation is disabled while any record is invalid. Duplicate records are identified and excluded. Valid, non-duplicate records may be submitted for confirmation.
- **Lifecycle**: Created during file review, recalculated on the server when confirmed, and discarded after completion or cancellation.

### Go Force Session Game Snapshot (existing, extended)

Represents a game captured for a started session.

- **Fields**: `title_snapshot`, `source_year`, `display_order`, `developer_snapshot`, `publisher_snapshot`, `genre_snapshot`, and `cover_art_url_snapshot`, extended with `release_date_snapshot`, `platforms_snapshot`, and `youtube_video_trailer_snapshot`.
- **Validation**: New snapshot fields may be empty when the annual record has no value.
- **Relationship**: Snapshot values are set from the annual game when the session-game record is created; updates to the annual game do not alter an existing production session snapshot. Prelaunch test sessions may be deleted and recreated after the final annual list is imported.

### Session Game Details View (derived)

Represents the metadata shown for a selected game to session participants and viewers.

- **Fields**: `title_snapshot`, `developer_snapshot`, `publisher_snapshot`, `genre_snapshot`, `cover_art_url_snapshot`, `release_date_snapshot`, `platforms_snapshot`, and `youtube_video_trailer_snapshot` from the associated session-game snapshot.
- **Presentation**: On the player's open-voting screen, place cover art on the left side of the game details, with the existing no-art fallback. Show available platforms and release date. Provide a clearly labeled YouTube link that opens in a new window when clicked; omit it when no trailer is available. Reuse captured metadata on game-master and results views.
- **Data source**: Use the session snapshot, not the current annual-game row, so later edits do not change an active or completed session's details.

## Import Rules

1. Only an authorized Go Force admin can import annual games.
2. One import file describes a single GOTY year.
3. The review displays the new and existing metadata fields before saving.
4. Invalid input prevents confirmation; the admin corrects the source file and reviews it again.
5. Duplicate titles in the upload and annual list are reported and skipped.
6. Confirmed records are inserted as one batch; errors do not leave a partial batch or overwrite existing records.
7. Changes to annual entries do not change an already-started session's captured game metadata.
8. Live session and results views display the captured metadata, including cover art and a trailer link when available.
