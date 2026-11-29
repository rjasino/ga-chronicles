# IGDB Game Details Console Fetcher

Local-only Python console application for searching IGDB API v4 and viewing or exporting game metadata.

## Setup (Local `venv`)

From `apps/igdb-fetcher/`:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pip install -e .
```

## Configure Local Keys

Copy `.env.example` to `.env` and fill in your Twitch/IGDB credentials:

```powershell
Copy-Item .env.example .env
```

```dotenv
IGDB_CLIENT_ID=your_twitch_client_id_here
IGDB_CLIENT_SECRET=your_twitch_client_secret_here
# Optional: IGDB_OUTPUT_DIR=./output
```

`.env` and `.venv/` are git-ignored and will never be committed.

## Usage

Interactive mode:

```powershell
python -m igdb_fetcher
```

One-shot search with automatic JSON export:

```powershell
python -m igdb_fetcher "Elden Ring" --export
```

## Run Tests (Offline)

```powershell
pytest
```
