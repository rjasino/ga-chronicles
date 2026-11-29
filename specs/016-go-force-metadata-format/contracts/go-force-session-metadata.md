# Go Force Session Metadata Display Contract

## Views

Use the game metadata captured for a session in:

- The player's open-voting screen while a selected game is awaiting votes, and when its outcome is shown.
- The game master's session screen while a selected game is being presented and when its outcome is shown.
- Finalist cards and published session results, including round selection history.

## Displayed Values

Show the available session snapshot values for cover art, platform(s), release date, and trailer URL, alongside existing title, developer, publisher, and genre details.

- On the player's open-voting screen, display the cover art on the left side of the game details, with the existing accessible image text and no-cover fallback.
- Display platforms and release date as readable text when present.
- Display a YouTube video URL as a clearly labeled, keyboard-accessible link when present. Clicking the link opens it in a new window (`target="_blank"` with `rel="noopener noreferrer"`). Do not render an embedded or autoplaying video.
- Omit absent platform, date, and trailer details. Missing metadata must not prevent a session card or results page from loading.

## Data Consistency

- Session and results views read the session-game snapshot fields, including the existing cover-art snapshot and new release-date, platform, and trailer snapshots.
- Do not look up current annual-game metadata to populate an existing session view; annual-list edits must not change the game details already captured by that session.
- The same shared game-details presentation is used across player, game-master, and results views so labels and fallback behavior remain consistent.
- Before the first production session is created, disposable prelaunch test sessions may be deleted and recreated from the final annual-game list. Do not add a snapshot-refresh flow for those test sessions; production session snapshots remain fixed.
