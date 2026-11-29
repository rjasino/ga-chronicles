# Data Model: IGDB Game Details Console Fetcher

**Feature**: `015-igdb-game-fetcher` | **Date**: 2026-11-27

## Entities

### 1. LocalConfig
Represents validated local configuration loaded from `.env` / environment variables.

| Field | Type | Required | Default | Validation / Rules |
|-------|------|----------|---------|--------------------|
| `client_id` | `str` | Yes | — | Loaded from `IGDB_CLIENT_ID`; non-empty after stripping whitespace |
| `client_secret` | `str` | Yes | — | Loaded from `IGDB_CLIENT_SECRET`; non-empty after stripping whitespace; never logged or printed |
| `output_dir` | `Path` | No | `./output` (relative to app dir) | Loaded from `IGDB_OUTPUT_DIR` if set |

### 2. OAuthToken
Represents a Twitch OAuth2 App Access Token used for IGDB v4 requests.

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `access_token` | `str` | Yes | Bearer token returned by Twitch OAuth2 |
| `expires_in` | `int` | Yes | Lifetime in seconds |
| `token_type` | `str` | Yes | Expected `"bearer"` |

### 3. GameSearchCandidate
Lightweight search result displayed for user disambiguation when searching by title.

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `id` | `int` | Yes | IGDB game ID |
| `name` | `str` | Yes | Game title |
| `release_year` | `int \| None` | No | Derived from `first_release_date` Unix timestamp; displayed as `"TBD"` / `"N/A"` if absent |
| `platforms` | `list[str]` | No | Platform names (e.g., `["PC (Microsoft Windows)", "PlayStation 5"]`); empty list if absent |

### 4. GameDetails
Full structured metadata for a selected game, used for both console rendering and optional JSON export.

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `id` | `int` | Yes | IGDB game ID |
| `name` | `str` | Yes | Official game title |
| `summary` | `str \| None` | No | Game description / synopsis |
| `release_date` | `str \| None` | No | ISO-8601 date (`YYYY-MM-DD`) converted from `first_release_date` UTC timestamp |
| `genres` | `list[str]` | No | Genre names |
| `platforms` | `list[str]` | No | Platform names |
| `developers` | `list[str]` | No | Company names from `involved_companies` where `developer == True` |
| `publishers` | `list[str]` | No | Company names from `involved_companies` where `publisher == True` |
| `rating` | `float \| None` | No | IGDB `total_rating` rounded to 1 decimal place (0–100) |
| `cover_url` | `str \| None` | No | Normalized `https://` cover URL (`t_cover_big`) |
| `youtube_url` | `str \| None` | No | First trailer URL (`https://www.youtube.com/watch?v=<video_id>`) |

## State & Flow

1. **Startup**: `LocalConfig` is loaded and validated. Missing `IGDB_CLIENT_ID` or `IGDB_CLIENT_SECRET` raises a `ConfigError` with setup instructions before any network call.
2. **Auth**: `OAuthToken` is acquired once per CLI session (or refreshed if expired).
3. **Search**: User query produces `list[GameSearchCandidate]`. If empty, notify user. If 1 or more, user selects by index (or auto-selects if `--first` flag is passed).
4. **Display & Optional Export**: Selected `GameDetails` is rendered to console; if user chooses to save (or passes `--export`), `GameDetails` is serialized to `<slug>-<id>.json` in `output_dir`.
