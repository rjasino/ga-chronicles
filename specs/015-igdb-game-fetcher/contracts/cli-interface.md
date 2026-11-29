# CLI & Output Contract: IGDB Game Details Console Fetcher

**Feature**: `015-igdb-game-fetcher` | **Date**: 2026-11-27

## Command Invocation

Run from `apps/igdb-fetcher/` (with `.venv` activated):

```text
python -m igdb_fetcher [QUERY] [--limit N] [--export] [--output-dir PATH] [--env-file PATH]
```

### Arguments & Options

| Argument / Flag | Default | Description |
|-----------------|---------|-------------|
| `QUERY` (optional positional) | Interactive prompt | Game title to search for. If omitted, enters interactive prompt loop. |
| `--limit N` | `10` | Maximum number of search candidates to return (1–25). |
| `--export` | `false` | Automatically save fetched game details to a JSON file without prompting. |
| `--output-dir PATH` | `IGDB_OUTPUT_DIR` or `./output` | Directory where exported JSON files are written. |
| `--env-file PATH` | `./.env` | Path to local `.env` file containing IGDB credentials. |

## Environment Variables Contract (`.env`)

```dotenv
IGDB_CLIENT_ID=your_twitch_client_id_here
IGDB_CLIENT_SECRET=your_twitch_client_secret_here
# Optional: directory for exported JSON files (default: ./output)
# IGDB_OUTPUT_DIR=./output
```

## Console Output Contract

- **Search Candidates Table**: Columns `#`, `Title`, `Year`, `Platforms`.
- **Game Details Panel**: Displays `Title`, `IGDB ID`, `Release Date`, `Rating`, `Genres`, `Platforms`, `Developers`, `Publishers`, `Cover URL`, `Trailer URL`, and `Summary`. Missing values render as `N/A`.
- **Error Messages**: Printed cleanly with actionable guidance; never print `IGDB_CLIENT_SECRET` or raw stack traces.
- **Exit Codes**:
  - `0`: Normal completion or user quit (`q` / Ctrl+C).
  - `1`: Configuration error (missing `.env` keys), authentication failure, or fatal I/O/network error in non-interactive mode.

## JSON Export Schema (`<slug>-<id>.json`)

```json
{
  "id": 1942,
  "name": "The Witcher 3: Wild Hunt",
  "release_date": "2015-05-19",
  "rating": 92.4,
  "genres": ["Role-playing (RPG)", "Adventure"],
  "platforms": ["PC (Microsoft Windows)", "PlayStation 4", "Xbox One"],
  "developers": ["CD Projekt RED"],
  "publishers": ["WB Games", "CD Projekt"],
  "cover_url": "https://images.igdb.com/igdb/image/upload/t_cover_big/co1wyy.jpg",
  "youtube_url": "https://www.youtube.com/watch?v=c0i88t0Kacs",
  "summary": "..."
}
```
