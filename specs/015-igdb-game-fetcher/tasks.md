# Tasks: IGDB Game Details Console Fetcher

**Input**: Design documents from `/specs/015-igdb-game-fetcher/`
**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/cli-interface.md`, `quickstart.md`

**Tests**: Unit and CLI integration tests are included per Principle II (Testing Standards) of `.specify/memory/constitution.md` and `plan.md`, using `pytest` and `httpx.MockTransport` for offline deterministic execution.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., `US1`, `US2`, `US3`)
- Include exact file paths in descriptions

## Path Conventions

- Project root for this feature: `apps/igdb-fetcher/`
- Source package: `apps/igdb-fetcher/src/igdb_fetcher/`
- Tests: `apps/igdb-fetcher/tests/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialize `apps/igdb-fetcher/` project layout, isolated `venv`, dependencies, and local `.env.example` template.

- [X] T001 Create project directory structure (`src/igdb_fetcher/`, `tests/`, `output/`) in `apps/igdb-fetcher/` per `plan.md`
- [X] T002 Create `apps/igdb-fetcher/.gitignore` excluding `.venv/`, `__pycache__/`, `*.pyc`, `*.egg-info/`, `.pytest_cache/`, and `output/`
- [X] T003 [P] Create `apps/igdb-fetcher/pyproject.toml` and `apps/igdb-fetcher/requirements.txt` with `httpx`, `python-dotenv`, `rich`, and `pytest`
- [X] T004 Configure isolated Python virtual environment via `py -3.13 -m venv apps/igdb-fetcher/.venv` and install dependencies into `.venv`
- [X] T005 [P] Create `apps/igdb-fetcher/.env.example` documenting `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET`, and optional `IGDB_OUTPUT_DIR`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core domain exceptions, dataclasses, and shared test fixtures required by all user stories.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T006 Create domain exception hierarchy (`ConfigError`, `AuthError`, `IgdbApiError`, `RateLimitError`, `ExportError`) in `apps/igdb-fetcher/src/igdb_fetcher/errors.py`
- [X] T007 [P] Create dataclasses for `LocalConfig` (`LocalConfig.client_id`, `LocalConfig.client_secret`, `LocalConfig.output_dir` per `data-model.md`), `OAuthToken` (`OAuthToken.access_token`, `OAuthToken.expires_in`, `OAuthToken.token_type` per `data-model.md`), `GameSearchCandidate` (`GameSearchCandidate.id`, `GameSearchCandidate.name`, `GameSearchCandidate.release_year`, `GameSearchCandidate.platforms` per `data-model.md`), and `GameDetails` (`GameDetails.id`, `GameDetails.name`, `GameDetails.summary`, `GameDetails.release_date`, `GameDetails.genres`, `GameDetails.platforms`, `GameDetails.developers`, `GameDetails.publishers`, `GameDetails.rating`, `GameDetails.cover_url`, `GameDetails.youtube_url` per `data-model.md`) in `apps/igdb-fetcher/src/igdb_fetcher/models.py`
- [X] T008 [P] Create shared `pytest` fixtures and `httpx.MockTransport` helpers in `apps/igdb-fetcher/tests/conftest.py`

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Search and View Game Details (Priority: P1) 🎯 MVP

**Goal**: Allow a local user to search IGDB by game title, disambiguate matching candidates, and view formatted game details in the console.

**Independent Test**: Run `python -m igdb_fetcher "Elden Ring"` (or with mocked HTTP transport in `pytest`), verify matching candidates are listed with release year and platforms, select a game, and confirm full details render cleanly with `"N/A"` fallbacks for missing fields.

### Tests for User Story 1

- [X] T009 [P] [US1] Write unit tests for IGDB Apicalypse search/detail parsing, URL normalization, missing optional fields, network timeouts, and HTTP 429 rate-limit handling in `apps/igdb-fetcher/tests/test_client.py`
- [X] T010 [P] [US1] Write unit tests for `rich` search candidate table and game details panel rendering (including `"N/A"` fallbacks) in `apps/igdb-fetcher/tests/test_formatter.py`

### Implementation for User Story 1

- [X] T011 [US1] Implement Twitch OAuth2 `client_credentials` token retrieval and session caching (`OAuthToken.access_token`, `OAuthToken.expires_in`, `OAuthToken.token_type` per `data-model.md`) in `apps/igdb-fetcher/src/igdb_fetcher/auth.py`
- [X] T012 [US1] Implement IGDB API v4 `/v4/games` client with Apicalypse search, `GameSearchCandidate` mapping (`GameSearchCandidate.id`, `GameSearchCandidate.name`, `GameSearchCandidate.release_year`, `GameSearchCandidate.platforms` per `data-model.md`), `GameDetails` mapping (`GameDetails.id`, `GameDetails.name`, `GameDetails.summary`, `GameDetails.release_date`, `GameDetails.genres`, `GameDetails.platforms`, `GameDetails.developers`, `GameDetails.publishers`, `GameDetails.rating`, `GameDetails.cover_url`, `GameDetails.youtube_url` per `data-model.md`), and timeout/429 handling in `apps/igdb-fetcher/src/igdb_fetcher/client.py`
- [X] T013 [US1] Implement `rich` console candidate table and game details panel renderer with `"N/A"` fallbacks in `apps/igdb-fetcher/src/igdb_fetcher/formatter.py`
- [X] T014 [US1] Implement CLI argument parsing (`QUERY`, `--limit`, `--env-file`), interactive search/disambiguation loop, and graceful Ctrl+C/quit handling in `apps/igdb-fetcher/src/igdb_fetcher/cli.py` and `apps/igdb-fetcher/src/igdb_fetcher/__main__.py`
- [X] T015 [US1] Write CLI integration tests for one-shot query, interactive disambiguation, empty results, and quit/interrupt handling in `apps/igdb-fetcher/tests/test_cli.py`

**Checkpoint**: User Story 1 is fully functional and testable independently as the MVP.

---

## Phase 4: User Story 2 - Local Credential Configuration and Validation (Priority: P2)

**Goal**: Load IGDB credentials safely from a local `.env` file, validate them before external requests, and surface clear, secret-free error messages when keys are missing or rejected.

**Independent Test**: Copy `.env.example` to `.env`, test missing/blank keys to verify immediate actionable `ConfigError` output with exit code `1`, test rejected credentials to verify `AuthError` without exposing `IGDB_CLIENT_SECRET`, and test valid keys for automatic authentication.

### Tests for User Story 2

- [X] T016 [P] [US2] Write unit tests for `.env` loading, whitespace stripping, missing key validation, and secret non-exposure in `apps/igdb-fetcher/tests/test_config.py`
- [X] T017 [P] [US2] Write unit tests for Twitch OAuth2 401/403 rejection, malformed token payloads, and network errors without leaking `client_secret` in `apps/igdb-fetcher/tests/test_auth.py`

### Implementation for User Story 2

- [X] T018 [US2] Implement `.env` loading and credential validation (`LocalConfig.client_id`, `LocalConfig.client_secret`, `LocalConfig.output_dir` per `data-model.md`) in `apps/igdb-fetcher/src/igdb_fetcher/config.py`
- [X] T019 [US2] Wire startup credential validation and non-zero exit handling (`exit 1`) with secret-safe error formatting into `apps/igdb-fetcher/src/igdb_fetcher/cli.py`

**Checkpoint**: User Stories 1 and 2 both work independently and securely.

---

## Phase 5: User Story 3 - Export Fetched Game Details Locally (Priority: P3)

**Goal**: Allow the user to optionally save fetched `GameDetails` to a local `<slug>-<id>.json` file via `--export` or interactive prompt.

**Independent Test**: Fetch a game with `--export` (or confirm save at the interactive prompt) and verify a valid JSON file matching `contracts/cli-interface.md` is written to `output_dir`, and that unwritable paths produce a clean `ExportError` without crashing.

### Tests for User Story 3

- [X] T020 [P] [US3] Write unit tests for JSON export filename slugification, schema serialization, and unwritable-path `ExportError` handling in `apps/igdb-fetcher/tests/test_formatter.py`

### Implementation for User Story 3

- [X] T021 [US3] Implement local JSON export helper (`<slug>-<id>.json` matching `contracts/cli-interface.md`) in `apps/igdb-fetcher/src/igdb_fetcher/formatter.py`
- [X] T022 [US3] Add `--export` and `--output-dir` CLI options plus interactive save prompt to `apps/igdb-fetcher/src/igdb_fetcher/cli.py`
- [X] T023 [US3] Add CLI integration test for `--export` and interactive save flow in `apps/igdb-fetcher/tests/test_cli.py`

**Checkpoint**: All user stories (P1, P2, P3) are independently functional and verified.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Documentation, full offline test verification, and quickstart validation.

- [X] T024 [P] Create `apps/igdb-fetcher/README.md` documenting local `venv` setup, `.env` configuration, and CLI usage
- [X] T025 Run full `pytest` suite inside `apps/igdb-fetcher/.venv` and verify all tests pass offline
- [X] T026 Validate `specs/015-igdb-game-fetcher/quickstart.md` steps end-to-end (including `.env.example` and `.gitignore` verification)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 (`T001`–`T004`) — BLOCKS all user stories.
- **User Stories (Phase 3–5)**: All depend on Foundational (Phase 2) completion:
  - **US1 (Phase 3, P1)**: Core MVP — can start immediately after Phase 2.
  - **US2 (Phase 4, P2)**: Can run in parallel with US1 after Phase 2 (config/auth tests & `config.py`), then integrates into `cli.py`.
  - **US3 (Phase 5, P3)**: Can start after Phase 2; `T022`/`T023` extend `cli.py` after `T014`.
- **Polish (Phase 6)**: Depends on Phases 3–5 completion.

### Parallel Opportunities

- Phase 1: `T003` and `T005` can run in parallel after `T001`.
- Phase 2: `T007` and `T008` can run in parallel with `T006`.
- Phase 3 (US1): `T009` and `T010` can run in parallel; `T011` and `T013` can run in parallel.
- Phase 4 (US2): `T016` and `T017` can run in parallel.

---

## Parallel Example: User Story 1

```bash
# Run US1 test authoring in parallel:
Task: "T009 [P] [US1] Write unit tests for IGDB client in apps/igdb-fetcher/tests/test_client.py"
Task: "T010 [P] [US1] Write unit tests for formatter in apps/igdb-fetcher/tests/test_formatter.py"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 (Setup + `venv`) and Phase 2 (Foundational models/errors).
2. Complete Phase 3 (US1: auth, client, formatter, CLI).
3. Run `pytest` on US1 tests and verify interactive/CLI lookup works end-to-end.

### Incremental Delivery

1. Setup + Foundational → `apps/igdb-fetcher/.venv` ready.
2. Add US1 → Test independently (MVP console lookup).
3. Add US2 → Test `.env` validation & secret-safe auth errors.
4. Add US3 → Test `--export` & interactive JSON saving.
5. Complete Phase 6 Polish & quickstart validation.
