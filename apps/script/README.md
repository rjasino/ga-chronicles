# IGDB Metadata Fetcher (`apps/script`)

Local-only CLI utility that reads a CSV list of games and lazy-loads metadata from the IGDB API v4 `/multiquery` endpoint in batches of 10 queries per request to stay safely under IGDB rate limits.

## Setup

```bash
cd apps/script
uv sync
cp .env.example .env
# Edit .env with your IGDB_CLIENT_ID and IGDB_CLIENT_SECRET
```

## Credential Resolution Order

1. Inline CLI flags: `--client-id` and `--client-secret`
2. Environment variables: `IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET`
3. Local `.env` file (`apps/script/.env` or current working directory `.env`)

Never commit `.env` or hardcode secrets in source files.

## Usage

```bash
uv run --project apps/script python apps/script/igdb_fetch.py \
  --input docs/metadata/cleaned_games.csv \
  --output docs/metadata/games_metadata.json
```

### Options

| Flag | Default | Description |
| --- | --- | --- |
| `--input`, `-i` | *(required)* | Path to input CSV file |
| `--output`, `-o` | stdout | Path to write output JSON array |
| `--batch-size` | `10` | Queries per `/v4/multiquery` request (`1`–`10`) |
| `--delay` | `0.3` | Minimum seconds between API requests |
| `--title-column` | auto-detect | CSV column for game title (`title`, `name`, `game`, `game_title`) |
| `--year-column` | auto-detect | Optional CSV column for release year (`year`, `release_year`) |
| `--env-file` | auto-detect | Explicit path to a `.env` file |
| `--client-id` | env / `.env` | Inline Twitch/IGDB Client ID override |
| `--client-secret` | env / `.env` | Inline Twitch/IGDB Client Secret override |
| `--pretty` | `false` | Pretty-print output JSON |
| `--dry-run` | `false` | Print generated Apicalypse multiquery payloads without calling IGDB |

## Testing

```bash
uv run --project apps/script pytest
```
