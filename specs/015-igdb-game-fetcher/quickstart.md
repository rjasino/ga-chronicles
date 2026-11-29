# Quickstart: IGDB Game Details Console Fetcher

**Feature**: `015-igdb-game-fetcher` | **Date**: 2026-11-27

## Prerequisites

- Python 3.11+ installed locally (on Windows, verify with `py -3.13 --version`).
- A Twitch Developer account with a registered application providing a **Client ID** and **Client Secret** for IGDB API v4.

## 1. Local Environment Setup

From `apps/igdb-fetcher/`:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pip install -e .
```

## 2. Supply Your Local IGDB Keys

Copy the example environment file and add your personal keys:

```powershell
Copy-Item .env.example .env
```

Edit `apps/igdb-fetcher/.env`:

```dotenv
IGDB_CLIENT_ID=your_actual_client_id
IGDB_CLIENT_SECRET=your_actual_client_secret
```

> **Security note**: `.env` is ignored by `.gitignore` and will never be committed.

## 3. Run Automated Tests (Offline)

```powershell
pytest
```

Expected outcome: All unit and CLI integration tests pass without requiring live network access or real credentials.

## 4. Run the Console App

Interactive mode:

```powershell
python -m igdb_fetcher
```

One-shot query mode with optional JSON export:

```powershell
python -m igdb_fetcher "Elden Ring" --export
```

Expected outcome: Matching games are listed with release year and platforms; selecting a game displays its formatted details in the terminal and (when exported) writes `<slug>-<id>.json` to `apps/igdb-fetcher/output/`.
