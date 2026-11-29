# Implementation Plan: IGDB Game Details Console Fetcher

**Branch**: `015-igdb-game-fetcher` | **Date**: 2026-11-27 | **Spec**: [spec.md](file:///C:/Projects/ga-chronicles/specs/015-igdb-game-fetcher/spec.md)

**Input**: Feature specification from `/specs/015-igdb-game-fetcher/spec.md`

## Summary

Build a local-only Python console application under `apps/igdb-fetcher/` that loads user-supplied IGDB/Twitch credentials from a local `.env` file, authenticates via Twitch OAuth2 `client_credentials`, searches IGDB API v4 by game title, lets the user disambiguate candidates, displays formatted game metadata in the terminal, and optionally exports the structured game record to a local JSON file.

## Technical Context

**Language/Version**: Python 3.11+ (verified Python 3.13 available on local workstation via `py -3.13`)
**Virtual Environment**: Isolated Python `venv` at `apps/igdb-fetcher/.venv/` (created with `py -3.13 -m venv .venv`)
**Primary Dependencies**: `httpx` (HTTP client for Twitch OAuth2 and IGDB v4), `python-dotenv` (local `.env` loading), `rich` (clean console tables, panels, and prompts)
**Storage**: Local filesystem only (optional JSON export to `apps/igdb-fetcher/output/` or user-specified path; no database)
**Testing**: `pytest` with `respx` or `unittest.mock` / `httpx.MockTransport` for offline unit and integration tests
**Target Platform**: Local developer workstation (Windows PowerShell / cross-platform Python CLI)
**Project Type**: Local CLI / console application (no web server, no production deployment)
**Performance Goals**: Search and detail fetch complete within 5 seconds under normal network conditions; respect IGDB's 4 requests/second rate limit
**Constraints**: Local-only execution; credentials MUST be supplied via `.env` / environment variables and never hardcoded or committed to git; secret values MUST never be printed in logs or error messages
**Scale/Scope**: Single-user local utility; ~5–6 focused Python modules and comprehensive unit/integration tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Code Quality**: PASS — Modular package layout (`config`, `auth`, `client`, `models`, `formatter`, `cli`), type hints, docstrings, and clean separation of concerns.
- **II. Testing Standards**: PASS — Automated `pytest` unit and end-to-end CLI flow tests using mocked HTTP transport (`httpx.MockTransport`) so all tests run deterministically offline without live IGDB credentials.
- **III. User Experience Consistency**: PASS — Consistent, readable terminal output using `rich` tables/panels, clear numbered selection for disambiguation, `"N/A"` fallbacks for missing fields, and actionable error messages.
- **IV. Security**: PASS — `.env` is already excluded by root `.gitignore` (`.env*` + `!.env.example`); `.env.example` documents required keys with placeholder values; secrets are masked/omitted from all error output; minimal dependencies kept pinned and current.
- **V. Performance Requirements**: PASS — Single OAuth token fetched and reused for the session; single-query Apicalypse field expansion avoids N+1 follow-up calls per game; configurable HTTP timeouts prevent hangs.

*Post-Phase 1 Re-check*: All five gates remain PASS. No complexity violations or exceptions required.

## Project Structure

### Documentation (this feature)

```text
specs/015-igdb-game-fetcher/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
│   └── cli-interface.md # CLI arguments, interactive flow, and JSON export contract
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
apps/igdb-fetcher/
├── .venv/               # Local Python virtual environment (created via `venv`, git-ignored)
├── .gitignore           # Ignore .venv/, __pycache__/, *.egg-info/, .pytest_cache/, output/
├── .env.example         # Template documenting IGDB_CLIENT_ID, IGDB_CLIENT_SECRET, IGDB_OUTPUT_DIR
├── pyproject.toml       # Package metadata, pytest config, dependencies
├── requirements.txt     # Pinned runtime and test dependencies
├── README.md            # Local setup and usage instructions
├── src/
│   └── igdb_fetcher/
│       ├── __init__.py
│       ├── __main__.py  # Entry point for `python -m igdb_fetcher`
│       ├── cli.py       # Argument parsing, interactive loop, export prompt
│       ├── config.py    # Local .env loading and credential validation
│       ├── auth.py      # Twitch OAuth2 client_credentials token retrieval
│       ├── client.py    # IGDB API v4 Apicalypse search and detail queries
│       ├── models.py    # Dataclasses for Config, Token, SearchCandidate, GameDetails
│       ├── formatter.py # Console rendering (rich) and JSON export helper
│       └── errors.py    # Domain-specific user-facing exceptions
└── tests/
    ├── conftest.py
    ├── test_config.py
    ├── test_auth.py
    ├── test_client.py
    ├── test_formatter.py
    └── test_cli.py
```

**Structure Decision**: Target `apps/` as the monorepo applications folder by placing the console app in `apps/igdb-fetcher/` alongside `apps/web/`. Configure an isolated Python virtual environment using `venv` at `apps/igdb-fetcher/.venv/` (`py -3.13 -m venv .venv`) and keep `.venv/`, `.env`, and local exports git-ignored so Python tooling and secrets stay isolated from the Next.js workspace.

## Complexity Tracking

> No Constitution Check violations; nothing to justify.
