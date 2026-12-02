# Feature Specification: IGDB Game Details Console Fetcher

**Feature Branch**: `015-igdb-game-fetcher`

**Created**: 2026-11-27

**Completed**: 2026-11-28

**Status**: Done

**Input**: User description: "create a console app in python for fetching game details in IGDB. I do have account and access to it just provide a local env so I can supply my keys. This is a local only app and will not deploy to production."

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Search and View Game Details (Priority: P1)

A local user runs the console application, enters a game title (or selects from matching results), and immediately views structured details for that game—such as title, release date, genres, platforms, developer/publisher, summary, rating, cover artwork link, and trailer link—directly in the terminal.

**Why this priority**: Looking up and reading game details from IGDB is the core purpose of the application and delivers immediate value as a standalone MVP.

**Independent Test**: Can be fully tested by launching the console app with valid local credentials, searching for a known game title, and verifying that accurate game details are displayed in a readable format in the console.

**Acceptance Scenarios**:

1. **Given** valid IGDB credentials are configured in the local environment, **When** the user searches for a game by title, **Then** the application displays a list of matching games with distinguishing information (such as release year and platforms) so the user can pick the intended title.
2. **Given** a list of matching games is shown (or a single unambiguous match is found), **When** the user selects a game, **Then** the application displays the full game details in a clean, readable console layout.
3. **Given** the user searches for a title that has no matches in IGDB, **When** the lookup completes, **Then** the application informs the user clearly that no matching games were found and allows another search without crashing.

---

### User Story 2 - Local Credential Configuration and Validation (Priority: P2)

A local user sets up their personal IGDB account credentials in a local environment configuration file using a provided template, and the application automatically loads those keys on startup without requiring manual entry each time or exposing secrets in version control.

**Why this priority**: The user already has an IGDB account and needs a safe, frictionless way to supply their keys locally without risking accidental credential commits.

**Independent Test**: Can be tested independently by copying the provided environment template, leaving keys blank or invalid to verify clear error guidance, and then supplying valid keys to verify automatic authentication.

**Acceptance Scenarios**:

1. **Given** a fresh local setup, **When** the user inspects the project, **Then** a template environment file is available documenting every required credential variable, while the actual local environment file is excluded from version control.
2. **Given** required credentials are missing or empty in the local environment, **When** the user runs the console application, **Then** the application stops before making external requests and prints a clear, actionable message explaining which variables are missing and how to configure them.
3. **Given** credentials are invalid or rejected by IGDB, **When** the application attempts to authenticate, **Then** it reports the authentication failure clearly without exposing raw secret values in the output.

---

### User Story 3 - Export Fetched Game Details Locally (Priority: P3)

After fetching a game's details, the user can optionally save the structured game record to a local file for reuse in other local workflows or reference.

**Why this priority**: Exporting fetched details saves the user from re-querying or manually copying terminal output, while remaining optional to the core lookup experience.

**Independent Test**: Can be tested independently by fetching a game and choosing the save/export option, then verifying a valid, human-readable structured file is written to the local output path.

**Acceptance Scenarios**:

1. **Given** game details have been fetched for a selected title, **When** the user requests to save/export the result, **Then** the application writes the structured game details to a local file and confirms the saved file path in the console.
2. **Given** a target export file cannot be written (for example, due to permissions or an invalid path), **When** the export is attempted, **Then** the application displays a clear error message and does not crash or lose the already-fetched console output.

---

### Edge Cases

- What happens when IGDB is unreachable or the local machine has no internet connection? The application displays a friendly network/connectivity error and exits or returns to the prompt cleanly.
- What happens when IGDB rate-limits requests? The application detects the limit response and informs the user to wait briefly before retrying.
- What happens when a game in IGDB is missing optional fields (such as no release date, no rating, no cover image, or no trailer)? The application displays the available fields cleanly and marks missing fields as unavailable (e.g., "N/A") rather than failing.
- What happens when the user enters empty input or cancels/interrupts the console prompt? The application handles the cancellation gracefully without displaying a raw stack trace.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The application MUST run as an interactive local console utility that accepts game search queries from the user (via command arguments or interactive prompt).
- **FR-002**: The application MUST load IGDB access credentials exclusively from local environment configuration (such as a local `.env` file and/or local shell environment variables) and MUST NOT hardcode or commit real credentials.
- **FR-003**: The project MUST provide a sample environment template file documenting the required credential keys, and MUST ensure the user's local environment file is ignored by version control.
- **FR-004**: The application MUST authenticate with IGDB using the user's supplied credentials and obtain a valid access session automatically at runtime.
- **FR-005**: The application MUST allow users to search IGDB by game title and view matching candidates when multiple results exist, displaying enough context (e.g., title, release year, platforms) to disambiguate.
- **FR-006**: The application MUST fetch and display core game details for a selected game, including title, release date, genres, platforms, developers/publishers, summary, rating, cover artwork reference, and video/trailer reference when available.
- **FR-007**: The application MUST gracefully handle missing or null metadata fields from IGDB by displaying clear fallback indicators rather than failing.
- **FR-008**: The application MUST validate that required environment variables are present before querying IGDB and provide clear, actionable error messages when credentials are missing, malformed, or rejected—without printing secret values.
- **FR-009**: The application MUST handle network timeouts, service unavailability, and rate-limit responses gracefully with user-friendly messages.
- **FR-010**: The application MUST allow the user to optionally save fetched game details to a local structured file.
- **FR-011**: The application MUST remain strictly local-only, requiring no remote server, web hosting, or production deployment setup.

### Key Entities _(include if feature involves data)_

- **Local Credential Configuration**: User-supplied authentication values stored locally (client identifier, client secret, and optional output preferences), never committed to source control.
- **Game Search Candidate**: Lightweight summary returned from a title search, containing a unique game identifier, title, release year, and primary platforms for user selection.
- **Game Detail Record**: Complete retrieved metadata for a single game, including identifier, title, summary, release date, genres, platforms, involved companies (developers and publishers), rating, cover artwork reference, and trailer/video reference.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A user with valid IGDB credentials can configure their local environment file and fetch their first game's details in under 3 minutes from setup.
- **SC-002**: 100% of required credential keys are documented in the provided environment template, and zero real credentials are stored in tracked repository files.
- **SC-003**: For any valid game title query, matching results are presented in the console within 5 seconds under normal network conditions.
- **SC-004**: 100% of error conditions (missing credentials, invalid credentials, no search results, missing optional game fields, and network failures) produce a clear, human-readable message without unhandled crashes or raw tracebacks.

## Assumptions

- The user already possesses an active IGDB/Twitch developer account with a Client ID and Client Secret.
- The application will be executed on a local workstation with Python installed and internet access to reach IGDB services.
- No web interface, background daemon, database persistence, or production deployment pipeline is needed for this local utility.
- Interactive console prompts and/or CLI flags are both acceptable ways to supply a game query, with interactive fallback if no query argument is passed.
