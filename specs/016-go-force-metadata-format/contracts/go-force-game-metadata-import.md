# Go Force Game Metadata Import Contract

## Access and Location

- Only an authenticated admin authorized to manage Go Force can import annual games.
- Import controls remain in the annual eligible-games section of the Go Force admin experience, alongside the existing manual add form.
- The manual add form remains available. New metadata fields may be empty for records created through that existing form.
- This is the first production deployment of the metadata format. Existing annual-game entries are prelaunch test data and may be deleted and reimported in the new format; the importer does not need an update/merge mode for matching titles.

## JSON File Shape

The root value is a non-empty JSON array. Each object uses the exact field names and value shapes below:

| Field | Value shape | Validation |
| --- | --- | --- |
| `title` | Text | Required; 1–200 characters after trimming |
| `gotyYear` | Whole number | Required; 2000–2100; one year per file |
| `genre` | Text | Required; comma-separated genres remain one text value; existing limit 120 characters |
| `platforms` | Array of text | Required; contains at least one nonblank platform; duplicate platform labels are invalid |
| `release_date` | Text date | Required; a real calendar date in `YYYY-MM-DD` format |
| `developer` | Text | Required; comma-separated names remain one text value; existing limit 160 characters |
| `publisher` | Text | Required; comma-separated names remain one text value; existing limit 160 characters |
| `eligibilityState` | Text enum | Required; `eligible` or `ineligible` |
| `displayOrder` | Whole number | Required; 0–10,000 inclusive, matching the existing annual-game rule |
| `cover_art` | HTTP(S) URL or blank | Key is required; blank is allowed when no cover art is available |
| `youtube_video_trailer` | YouTube video URL or blank | Key is required; blank is allowed when no trailer is available; nonblank URLs must use a YouTube host (`youtube.com` or `youtu.be`) over HTTP(S) |

Example:

```json
[
  {
    "title": "Grand Theft Auto VI",
    "gotyYear": 2026,
    "genre": "Shooter, Racing, Adventure",
    "platforms": ["Xbox Series X|S", "PlayStation 5"],
    "release_date": "2026-11-19",
    "developer": "Rockstar Games, Rockstar North",
    "publisher": "Rockstar Games, Take-Two Interactive",
    "eligibilityState": "eligible",
    "displayOrder": 1,
    "cover_art": "https://images.igdb.com/igdb/image/upload/t_cover_big/cocv1v.jpg",
    "youtube_video_trailer": "https://www.youtube.com/watch?v=QdBZY2fkU-0"
  }
]
```

The existing maximum file size of 512 KiB and maximum of 500 records per import remain in effect. New metadata values are retained for imported annual games. Legacy annual games and manually added games may have empty values for new metadata fields.

## Review and Confirmation

1. The admin selects a JSON file. The screen enforces the size limit, parses the root array, and validates each record.
2. The screen previews every metadata field, the selected GOTY year, the number of records to add, duplicate findings, and record/field validation errors.
3. Confirmation is disabled while structural or record validation errors remain.
4. Duplicate titles within the file or already in that year's list are identified using trimmed, case-insensitive matching and are skipped without replacing stored entries.
5. On confirmation, the server independently checks the verified admin session, file size, JSON structure, field values, year consistency, and duplicates before persisting the accepted records as one atomic batch.
6. Success feedback reports the added and skipped counts. Persistence errors leave the existing list unchanged and ask the admin to review again.
7. Cancelling or leaving the review without confirmation makes no change to the annual list.

## Persistence and Session Consistency

- New annual-game values are stored with the game record; values are not limited to the temporary preview.
- The session game list and metadata are captured when a session starts. Later annual-list updates do not rewrite a started session's snapshots.
- Before the first production session is created, prelaunch test sessions may be deleted and recreated after the production annual list is imported. No metadata backfill into those test snapshots is required.
- Captured cover art, platforms, release date, and trailer links are used by live player/game-master screens and session results as described in [the session metadata contract](./go-force-session-metadata.md).
- No public endpoint, external service, or durable import-history record is introduced.
