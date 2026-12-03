# Feature Specification: Go Force Game Metadata Format

**Feature Branch**: `016-go-force-metadata-format`

**Created**: 2026-11-29

**Completed**: 2026-12-01

**Status**: Done

**Input**: User description: "adjust the screen with the new metadata format for the ingestion of games in go force. Current format contains title, gotyYear, genre, platforms, release_date, developer, publisher, eligibilityState, displayOrder, cover_art, and youtube_video_trailer. During GOTY voting, show cover art on the left and a YouTube link that opens in a new window."

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Ingest games in the current metadata format (Priority: P1)

An authorized Go Force admin uploads the annual games file using the current metadata format and sees all supplied game information represented correctly in the ingestion screen before adding it to the annual list.

**Why this priority**: The screen must accept the agreed metadata shape for admins to seed and maintain the Go Force game list without reformatting each record by hand.

**Independent Test**: Upload a valid file containing one or more game records in the documented format, review the entries, confirm, and verify that the annual list contains the supplied values.

**Acceptance Scenarios**:

1. **Given** an authorized admin has a file containing a JSON array of game records in the current format, **When** they choose the file for ingestion, **Then** the screen recognizes each record and displays its title, GOTY year, genre, platforms, release date, developer, publisher, eligibility state, display order, cover art, and trailer.
2. **Given** the review shows valid records, **When** the admin confirms ingestion, **Then** the games are added to the matching annual Go Force list with their supplied metadata.
3. **Given** a game record has multiple platforms, genres, developers, or publishers represented in their accepted field, **When** the admin reviews the record, **Then** the screen preserves and displays the complete supplied value without dropping entries.

---

### User Story 2 - Correct invalid metadata before ingestion (Priority: P2)

An admin receives clear, record-specific feedback when metadata is missing, malformed, or uses the wrong value type, and can correct the file without changing the existing annual list.

**Why this priority**: Clear validation prevents incomplete or misclassified game entries from reaching the live Go Force list.

**Independent Test**: Review files containing malformed JSON, invalid dates, wrong field types, missing fields, or invalid URLs, and verify the screen identifies the issue and prevents confirmation until corrected.

**Acceptance Scenarios**:

1. **Given** a file is not a JSON array or contains malformed JSON, **When** the admin selects it, **Then** the screen explains that the file cannot be read and saves no games.
2. **Given** one or more records do not conform to the current metadata format, **When** the admin reviews the file, **Then** the screen identifies each affected record and field and prevents confirmation while errors remain.
3. **Given** an upload contains a duplicate title for the same GOTY year, **When** the admin reviews it, **Then** the duplicate is identified and cannot create a second annual entry.
4. **Given** the admin cancels or leaves the review without confirming, **When** they return to the annual list, **Then** no changes from that upload have been saved.

---

### User Story 3 - Use game metadata during the GOTY session (Priority: P2)

During a live Go Force session and when reviewing its results, players and the game master can use the imported game details to recognize and discuss each selection. The session shows available cover art, platforms, release date, and a direct trailer link from the metadata captured for that session.

**Why this priority**: Game details make selections easier to recognize during voting and give players a useful reference without leaving the GOTY experience to search manually.

**Independent Test**: Open voting for a session game with cover art, platforms, release date, and a YouTube link; verify the player screen shows the cover art on the left and clicking the link opens YouTube in a new window. Verify the captured details also appear on results pages and missing optional details do not break the session view.

**Acceptance Scenarios**:

1. **Given** a player is on the open-voting screen for a session game with captured metadata, **When** the screen displays the game, **Then** it places the cover art to the left of the game details and provides a clearly labeled YouTube link that opens in a new window when clicked.
2. **Given** a session game has no cover art or trailer URL, **When** its details are displayed, **Then** the screen uses the existing cover-art fallback and omits the unavailable trailer link without an error.
3. **Given** a selected session game has platforms and a release date, **When** its open-voting screen is displayed, **Then** those values appear with the game details.
4. **Given** a session is complete and its results are available, **When** a viewer reviews selected games and finalists, **Then** the results display the metadata captured for those session games, including available cover art and YouTube links.

### Edge Cases

- The file is empty, contains an empty array, or has no game records; the screen explains that there are no games to ingest and saves nothing.
- A record has a missing, blank, or incorrectly typed value; the screen names the record and field that needs correction.
- A date is not a valid calendar date in `YYYY-MM-DD` form; the record is rejected with a field-specific message.
- A platform list is empty, contains non-text values, or contains repeated values; the record is flagged for correction.
- Cover art or trailer links are blank or malformed; blank optional links remain empty, while malformed nonblank links are identified before confirmation.
- Two records have the same title in the same GOTY year, including differences only in capitalization or surrounding whitespace; only one may be ingested and the duplicate is reported.
- An annual list changes after a live Go Force session starts; the active session continues using its existing game list.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The Go Force ingestion screen MUST accept a JSON array containing one or more game records for a single GOTY year.
- **FR-002**: Each game record MUST use these exact field names: `title`, `gotyYear`, `genre`, `platforms`, `release_date`, `developer`, `publisher`, `eligibilityState`, `displayOrder`, `cover_art`, and `youtube_video_trailer`.
- **FR-003**: The screen MUST accept `title`, `genre`, `developer`, and `publisher` as text values; `gotyYear` and `displayOrder` as whole numbers; and `platforms` as an array of text values.
- **FR-004**: The screen MUST accept `release_date` as a valid calendar date formatted `YYYY-MM-DD`.
- **FR-005**: The screen MUST validate `eligibilityState` against the eligibility values supported by Go Force and validate `displayOrder` as a whole number from 0 through 10,000 inclusive.
- **FR-006**: The screen MUST accept `cover_art` as an HTTP(S) link or blank value and `youtube_video_trailer` as a YouTube video link or blank value. A nonblank value MUST pass the corresponding link validation.
- **FR-007**: Before confirmation, the screen MUST show each record and all fields in the current format, including all supplied platform values, and MUST identify validation errors by record and field.
- **FR-008**: The screen MUST prevent confirmation when the file structure or any game record violates the accepted format.
- **FR-009**: The screen MUST identify duplicate titles within the upload and titles already present for the same GOTY year, ignoring letter case and surrounding whitespace, and MUST NOT create duplicate annual entries.
- **FR-010**: The screen MUST add records only after an authorized admin confirms a valid review. Cancelling or leaving the review MUST leave the annual list unchanged.
- **FR-011**: After ingestion, the screen MUST report the number of games added and any duplicate records skipped.
- **FR-012**: Ingested records MUST appear in the annual list with the values supplied in the file.
- **FR-013**: Changes to an annual list MUST NOT change the game list already captured by a started Go Force session.
- **FR-014**: On the player's open-voting screen, the session MUST display the selected game's cover art on the left side of its details and provide a clearly labeled YouTube link that opens in a new window when clicked.
- **FR-015**: The Go Force results view MUST display available game metadata captured by the session, including cover art and trailer links, for round selections and finalists.
- **FR-016**: Missing optional session metadata MUST be omitted or shown with the established fallback treatment without preventing a session or results view from loading.
- **FR-017**: The player open-voting screen MUST display available platforms and release date from the session game's captured metadata.

### Key Entities _(include if feature involves data)_

- **Go Force Game Record**: One annual game entry with title, GOTY year, genre, platforms, release date, developer, publisher, eligibility state, display order, cover-art link, and trailer link.
- **Game Metadata File**: A JSON array of game records for one GOTY year, supplied by an authorized admin for ingestion.
- **Ingestion Review**: The pre-save view of parsed game records, validation findings, duplicate findings, and the expected additions for admin confirmation.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: An admin can review and ingest 50 valid game records for one GOTY year in under 2 minutes, excluding time spent preparing the file.
- **SC-002**: During pre-confirmation review, 100% of ingested records display all 11 metadata fields; after confirmation, 100% of records retain their supplied values in the annual game list.
- **SC-003**: 100% of malformed files and invalid records are prevented from changing the annual list, with the affected record and field identified.
- **SC-004**: 100% of duplicate titles in the same GOTY year are identified and do not create duplicate annual entries.
- **SC-005**: Admins can complete a valid ingestion review and confirm it without manually re-entering any metadata field.
- **SC-006**: 100% of open-voting screens and results display available session metadata; the open-voting screen places cover art to the left of the game details and opens the YouTube link in a new window when clicked. Missing optional values do not cause display errors.

## Assumptions

- The screen is part of the existing Go Force annual eligible-games administration experience and is available only to admins already authorized to manage that list.
- One upload covers one GOTY year. All records in a file therefore share the same `gotyYear` value.
- The example provided by the user defines the current format and exact field spelling, including underscore and camel-case differences.
- `genre`, `developer`, and `publisher` remain text fields; comma-separated values are preserved as supplied. `platforms` is the multi-value array field.
- Eligibility values and valid year ranges follow the existing Go Force annual game rules.
- Cover art and trailer links are optional; a blank value is accepted when a game has no available image or trailer.
- Ingestion adds games to the annual list and does not replace existing entries. Duplicate titles are skipped and reported.
- A started Go Force session retains the game list it captured when it began.
- This is the first production deployment of the metadata format. Existing annual-game entries and Go Force sessions are prelaunch test data and may be deleted and recreated; the feature does not need to backfill metadata into them or preserve their snapshots.
- Before the first production Go Force session is created, the admin will load the production annual-game list using the complete metadata format. Session snapshots remain fixed after creation for actual sessions.
