# Research: IGDB Game Details Console Fetcher

**Feature**: `015-igdb-game-fetcher` | **Date**: 2026-11-27

## 1. Python Runtime & Packaging

- **Decision**: Target Python 3.11+ (verified `Python 3.13` installed via `py -3.13` on Windows) using a local virtual environment (`apps/igdb-fetcher/.venv`) and standard `pyproject.toml` + `requirements.txt`.
- **Rationale**: `python` on the default `pyenv` shim currently resolves to `3.7.4`, whereas `py -3.13` resolves to `Python 3.13 (64-bit)`. Using a project-local `.venv` created with `py -3.13 -m venv .venv` isolates dependencies and avoids modifying global Python installations.
- **Alternatives considered**:
  - Supporting Python 3.7: Rejected because 3.7 is end-of-life and lacks modern typing (`|`, `list[str]`) and current `httpx` support.
  - Using Poetry/uv: Rejected to keep local setup simple with standard `venv` + `pip` (`requirements.txt`).

## 2. HTTP Client & Local Environment Loading

- **Decision**: Use `httpx` for HTTP requests, `python-dotenv` for loading `.env`, and `rich` for terminal formatting.
- **Rationale**:
  - `httpx` provides clean timeouts, connection reuse, and built-in `httpx.MockTransport` for deterministic offline testing without extra mocking libraries.
  - `python-dotenv` is the de facto standard for loading local `.env` files with `override=False` (or explicit `.env` path resolution) so shell environment variables also work.
  - `rich` renders clean tables, panels, and readable error messages in Windows Terminal / PowerShell.
- **Alternatives considered**:
  - `requests` + `urllib`: `httpx` has a cleaner transport-mocking story for tests and explicit default timeouts.
  - `igdb-api-v4` wrapper library: Rejected because a direct `httpx` client is lighter, easier to test, avoids wrapper lag, and gives full control over error messages and rate-limit handling.

## 3. IGDB API v4 Authentication & Querying

- **Decision**: Authenticate via Twitch OAuth2 `client_credentials` grant (`POST https://id.twitch.tv/oauth2/token`) and query IGDB v4 (`POST https://api.igdb.com/v4/games`) using Apicalypse query syntax.
- **Rationale**:
  - IGDB v4 requires a Twitch `Client-ID` and `Client-Secret` to obtain a short-lived Bearer `access_token`.
  - Sending `Client-ID` and `Authorization: Bearer <token>` headers to `POST https://api.igdb.com/v4/games` with Apicalypse body `search "<query>"; fields ...; limit 10;` retrieves all needed fields (including expanded `genres.name`, `platforms.name`, `involved_companies.company.name`, `cover.url`, `videos.video_id`) in a single round-trip.
  - Cover URLs returned as protocol-relative `//images.igdb.com/igdb/image/upload/t_thumb/...` are normalized to `https://` and upgraded from `t_thumb` to `t_cover_big`.
  - Video IDs from `videos.video_id` are formatted as `https://www.youtube.com/watch?v=<video_id>`.
- **Alternatives considered**:
  - Separate requests per entity (genres, platforms, companies): Rejected as unnecessary N+1 API calls that risk hitting IGDB's 4 req/s rate limit.

## 4. Local-Only Secrets & Git Hygiene

- **Decision**: Provide `apps/igdb-fetcher/.env.example` with placeholder keys (`IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET`, optional `IGDB_OUTPUT_DIR`) and rely on the root `.gitignore` (which already contains `.env*` and `!.env.example`) plus `.venv/` exclusion.
- **Rationale**: Prevents accidental commit of real Twitch/IGDB credentials while giving the user a 1-step copy-and-fill setup.
- **Alternatives considered**:
  - OS keyring storage: Overkill for a simple local `.env` request; `.env` directly matches the user's request ("provide a local env so I can supply my keys").
