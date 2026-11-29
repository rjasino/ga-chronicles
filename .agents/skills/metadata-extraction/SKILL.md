---
name: "metadata-extraction"
description: "Extracts metadata for a game based on the analysis summary. Use when the agent needs to generate metadata for a game based on the analysis summary, run the metadata extraction Python script against a cleaned game CSV, or compile structured game metadata JSON."
---
# Metadata Extraction

Extract and normalize structured game metadata into a JSON array by combining the `game-analyzer` brief summary, the cleaned game list CSV, and the project's IGDB Python script.

## Workflow

### 1. Read the analysis summary and cleaned CSV
Read both deliverables produced by the `game-analyzer` agent (typically located in `docs/metadata/`):
- **Brief analysis summary**: Provides target year (`gotyYear`), release context (full launch, 1.0 graduation, remake, expansion), disambiguation notes, and edge cases. Reading the summary first prevents lookup mismatches when titles share names with older editions, ports, or remasters.
- **Cleaned CSV file**: Provides the authoritative list of qualifying games so every approved title is represented in the final JSON output.

### 2. Query metadata with the Python script
Run the project's IGDB metadata fetcher (`apps/script/igdb_fetch.py`) against the cleaned CSV to retrieve base metadata from the IGDB v4 API:

```bash
uv run --project apps/script python apps/script/igdb_fetch.py \
  --input <path-to-cleaned-csv> \
  --output <path-to-raw-or-intermediate-json> \
  --pretty
```

The script automatically resolves `IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET` from environment variables or `apps/script/.env`. Inspect `apps/script/README.md` or run `--help` if you need custom flags such as `--title-column` or `--year-column`.

Using the official API script keeps lookups fast, consistent, and compliant. Only use metadata values that are publicly available and legally permitted (such as official IGDB API responses, official store/publisher listings, or authorized public APIs). Never use scraped data from third-party websites so the project avoids legal and licensing issues.

### 3. Normalize fields and reconcile gaps
Transform the script output into the final schema, verifying every game from the cleaned CSV against the analysis summary:

- **Required metadata fields per game**:
  - `title`: Official game title matching the qualifying release in the analysis summary.
  - `gotyYear`: Integer target award year established in the analysis summary (for example, `2025`).
  - `genre`: Genre string (if the script returns an array of genres, select the primary genre or format as a concise string).
  - `platforms`: Array of platform name strings (for example, `["PC (Microsoft Windows)", "PlayStation 5"]`).
  - `release_date`: Release date formatted as `"YYYY-MM-DD"`.
  - `developer`: Developer name string (if the script returns a list, format as a single string).
  - `publisher`: Publisher name string (if the script returns a list, format as a single string).
  - `eligibilityState`: Eligibility status string—set to `"eligible"` for qualifying games from the cleaned CSV unless the summary notes otherwise.
  - `displayOrder`: 1-based sequential integer (`1`, `2`, `3`, ...) reflecting the ordered list.
  - `cover_art`: Direct URL to a publicly available, authorized cover art image (or `""` if none is available).
  - `youtube_video_trailer`: Direct URL to the first available YouTube trailer or gameplay video (for example, the first entry in `youtube_videos` from the script output). If no video is available, leave it as an empty string `""`.

If a title is unmatched or returns partial fields from the script, use the release context from the analysis summary (such as release year or platform notes) to locate the exact authorized entry from public official sources, without scraping. Confirm that every game in the cleaned CSV appears in the final JSON array so no entries are silently dropped.

### 4. Save the final JSON array
Write the compiled metadata as a single JSON array to the target output path (in `docs/metadata/` unless another path is specified).

## Output Format

Format the final JSON file as a single JSON array matching this exact schema so downstream consumers and import tools can parse every entry reliably:

```json
[
  {
    "title": "Game Title",
    "gotyYear": 2025,
    "genre": "Game Genre",
    "platforms": ["Platform 1", "Platform 2"],
    "release_date": "YYYY-MM-DD",
    "developer": "Developer Name",
    "publisher": "Publisher Name",
    "eligibilityState": "eligible",
    "displayOrder": 1,
    "cover_art": "URL to cover art image",
    "youtube_video_trailer": "URL to YouTube video trailer or gameplay video, get the first video that is available, if not available, leave it empty"
  }
]
```

### Example

```json
[
  {
    "title": "Example Game Title",
    "gotyYear": 2025,
    "genre": "Role-playing (RPG)",
    "platforms": ["PC (Microsoft Windows)", "PlayStation 5", "Xbox Series X|S"],
    "release_date": "2025-04-24",
    "developer": "Example Studio",
    "publisher": "Example Publisher",
    "eligibilityState": "eligible",
    "displayOrder": 1,
    "cover_art": "https://images.igdb.com/igdb/image/upload/t_cover_big/example_cover.jpg",
    "youtube_video_trailer": "https://www.youtube.com/watch?v=example_video_id"
  }
]
```
