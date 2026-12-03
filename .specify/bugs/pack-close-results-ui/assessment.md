# Bug Assessment: Pack Close Card Colors, Winner Full Card View, and Final Ballot Confetti

- **Slug**: pack-close-results-ui
- **Created**: 2026-12-03T10:46:45+08:00
- **Source**: pasted text + attached screenshot (`uploaded_media_1796265878635.png`)
- **Verdict**: valid
- **Severity**: medium

## Report (verbatim or summarized)

> when GM close a pack game are labeled eliminated and voted go. adjust the color for these to make it move visible. adhere to the current theme when doing this. use red and green as base color for this. another issue is the attached image, make this as full card view instead of just a name and add confetti effect when the final ballot closes.

Attached screenshot shows the facilitator/GM `complete` session card in dark theme:
- `GOTY 2026`
- `Ace Combat 8: Wings of Theve` (title only, no cover art or game details)
- `The results page is hidden until an admin publishes it.`
- `Publish results from the admin page`

## Symptom

Three related UI/UX issues in the Go Force session flow:
1. When a pack is closed, `TcgGameCard` styles advancing ("Advanced · N Go") cards in blue/white (`bg-blue text-white`, `border-blue`) and eliminated ("Eliminated") cards in muted gray (`bg-paper/90 text-muted border-line`, `opacity-75`), making the outcomes low-contrast/less distinct instead of using the theme's green and red base colors.
2. When the session reaches `complete` (after the final ballot closes), `FacilitatorSession` only displays the winning game's title as a plain heading (`winnerTitles.join(" / ")`) instead of a full `GameDetailsCard` view (cover art, developer, publisher, genre, platforms, release date, trailer link).
3. Closing the final ballot (`session.status === "complete"`) has no celebratory confetti effect.

## Reproduction

1. Start a Go Force session in `packs` mode, open a pack, cast at least one Go vote on one card and zero Go votes on another, and close the pack as GM. Observe the closed `TcgGameCard` badges and borders use blue and muted gray rather than green and red.
2. Advance through Round 3 to `final_ballot`, submit ballots, and close the final ballot as GM.
3. Observe the `session.status === "complete"` section in `FacilitatorSession`: it renders only the winner's title text (as shown in the attached screenshot) and no confetti animation plays.

## Suspected Code Paths

- `apps/web/src/components/go-force/tcg-game-card.tsx:70-78,110-145` — Closed-pack card border/background (`border-blue bg-blue/5`, `opacity-75`), outcome badge (`bg-blue text-white` vs `bg-paper/90 text-muted border border-line`), and `Champions:` text (`text-blue`).
- `apps/web/src/app/globals.css:22-27,52-57,85-90` — Defines the light and `[data-theme="dark"]` green/red semantic tokens (`--red`, `--danger-bg`, `--danger-ink`, `--success`, `--success-bg`, `--success-ink`, `--success-line`) used elsewhere in Go Force (`vote-choice-label.tsx`).
- `apps/web/src/components/go-force/results-page.tsx:125-140` — Pack card outcome on the results page also uses `text-muted` for `"Eliminated"` (whereas round selections at lines 168-171 use `text-success-ink` / `text-danger-ink`).
- `apps/web/src/components/go-force/facilitator-session.tsx:251-253,426-449` — Computes `winnerTitles` strings only and renders `<h2>{winnerTitles.join(" / ") || "Winner recorded"}</h2>` inside `session.status === "complete"`.
- `apps/web/src/components/go-force/player-session.tsx:483-498` — `session.status === "complete"` view for players/spectators (currently shows generic `"The GOTY has been decided"` without winner card or confetti).
- `apps/web/src/components/go-force/game-details-card.tsx:34-113` — Existing full game card component (`GameDetailsCard`) already used in `final_ballot` (`facilitator-session.tsx:409`, `player-session.tsx:446`) and `results-page.tsx:68,155`.

## Root Cause Hypothesis

1. `TcgGameCard` was implemented with `blue` and `muted`/`paper` utility classes rather than the existing theme green (`success-line`, `success-bg`, `success-ink`) and red (`red`, `danger-bg`, `danger-ink`) tokens established in `globals.css` and `VoteChoiceLabel`.
2. `FacilitatorSession`'s `complete` block predated or bypassed `GameDetailsCard` and only mapped `winner_game_ids` to `title_snapshot`.
3. No confetti component or library (`package.json` has no confetti dependency) was added for the `final_ballot` -> `complete` transition.

Confidence: high.

## Proposed Remediation

**Preferred**:
1. **Pack close colors (`TcgGameCard`)**: Update `apps/web/src/components/go-force/tcg-game-card.tsx` to use the theme's green and red tokens in both light and dark modes:
   - Advanced / voted Go: green-based border/tint (`border-success-line bg-success-bg/60`), high-contrast green badge (`border border-success-line bg-success-bg text-success-ink` or solid `bg-success-line text-white`), and `text-success-ink` for the `Champions:` line.
   - Eliminated: red-based border/tint (`border-red/70 bg-danger-bg/40`) and high-contrast red badge (`border border-red bg-danger-bg text-danger-ink`) without washing out readability (`opacity-75` can be softened or kept only on cover art if needed).
   - Optionally align `apps/web/src/components/go-force/results-page.tsx:129` to use `text-danger-ink` for `"Eliminated"` to match lines 168-171.
2. **Full card view for session winner**: In `apps/web/src/components/go-force/facilitator-session.tsx`, map `data.result?.winner_game_ids` to full `SessionGameSnapshot` objects from `data.games` and render `<GameDetailsCard />` for each winner inside the `session.status === "complete"` section (falling back to the plain heading only if no matching game snapshot is found). Keep the `GOTY {session.goty_year}` eyebrow and results-visibility status/link alongside it.
3. **Confetti on final ballot close and advancing pack close**: Add `canvas-confetti` (and `@types/canvas-confetti`) and trigger a celebratory confetti burst (`disableForReducedMotion: true`) using the theme's palette when:
   - `session.status` transitions from `final_ballot` to `complete` in both `FacilitatorSession` and `PlayerSession`, and
   - a pack/deck closes in `TcgPackStage` (`closed_at` transitions from `null` to non-null) **only if** at least one card in that pack has `advancement_outcome === "advanced"`.
   Also render the winner `GameDetailsCard` list in `PlayerSession`'s `session.status === "complete"` section so players see the full winner card as well.

**Alternatives**:
- Custom zero-dependency `<canvas>` burst: avoids adding `canvas-confetti` to `package.json`, at the cost of maintaining custom particle physics and HiDPI/resize handling. (Not chosen per user preference.)

**Files likely to change**:
- `apps/web/package.json` (add `canvas-confetti` + `@types/canvas-confetti`)
- `apps/web/src/components/go-force/tcg-game-card.tsx`
- `apps/web/src/components/go-force/facilitator-session.tsx`
- `apps/web/src/components/go-force/player-session.tsx`
- `apps/web/src/components/go-force/results-page.tsx` (align `"Eliminated"` pack card color with `text-danger-ink`)
- `apps/web/src/components/go-force/final-ballot-confetti.tsx` (shared `fireThemeConfetti` helper + `FinalBallotConfetti` for `final_ballot` -> `complete`)
- `apps/web/src/components/go-force/tcg-pack-stage.tsx` (trigger `fireThemeConfetti` on pack close only when a card advances)
- `apps/web/tests/unit/go-force/tcg-pack-stage.test.tsx`
- Unit tests for `FacilitatorSession` / `PlayerSession` / `FinalBallotConfetti`

**Tests to add or update**:
- Update `tcg-pack-stage.test.tsx` to assert green (`success-*`) classes on `Advanced · N Go` cards, red (`red` / `danger-*`) classes on `Eliminated` cards, and that confetti fires on pack close only when at least one card advances.
- Add unit test verifying `FacilitatorSession` renders `GameDetailsCard` (cover/metadata/title) when `session.status === "complete"` and triggers the confetti effect when transitioning from `final_ballot` to `complete` (and respects `prefers-reduced-motion: reduce`).

## Risks & Considerations

- **Contrast in light & dark themes**: Using existing CSS variables (`--success-bg`, `--success-ink`, `--success-line`, `--danger-bg`, `--danger-ink`, `--red`) guarantees adherence to both light and `[data-theme="dark"]` palettes and preserves WCAG contrast.
- **Ties**: `winner_game_ids` is an array (`string[]`), so rendering a list of `GameDetailsCard` items handles ties cleanly.
- **Motion sensitivity & repeated firing**: Confetti must respect `prefers-reduced-motion: reduce` and only fire once per `final_ballot` -> `complete` transition (not on every re-render or unrelated state update).

## Open Questions

- None (user confirmed `canvas-confetti` and showing winner `GameDetailsCard` to players as well).
