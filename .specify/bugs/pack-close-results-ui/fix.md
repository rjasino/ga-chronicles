# Bug Fix: Pack Close Card Colors, Winner Full Card View, and Final Ballot Confetti

- **Slug**: pack-close-results-ui
- **Fixed**: 2026-12-03T10:57:50+08:00
- **Assessment**: ./assessment.md
- **Status**: applied

## Summary

Updated closed-pack `TcgGameCard` and `results-page.tsx` outcome styling to use the theme's green (`success-*`) and red (`red` / `danger-*`) tokens, replaced the plain-text winner title in `FacilitatorSession` and added full `GameDetailsCard` winner details in both `FacilitatorSession` and `PlayerSession`, and added a `canvas-confetti` celebration burst when a session transitions from `final_ballot` to `complete`.

## Changes

| File | Change | Notes |
|------|--------|-------|
| `apps/web/package.json` | modified | Added `canvas-confetti` and `@types/canvas-confetti` |
| `apps/web/src/components/go-force/tcg-game-card.tsx` | modified | Styled closed `advanced` cards/badges/champions with `success-*` green tokens and `eliminated` cards/badges with `red`/`danger-*` tokens |
| `apps/web/src/components/go-force/results-page.tsx` | modified | Styled pack `"Eliminated"` outcome text with `text-danger-ink` |
| `apps/web/src/components/go-force/final-ballot-confetti.tsx` | added | Exports `fireThemeConfetti()`, `FinalBallotConfetti` (`final_ballot` → `complete`), and `PackCloseConfetti` (fires on pack close only if at least one card has `advancement_outcome === "advanced"`, `disableForReducedMotion: true`) |
| `apps/web/src/components/go-force/winner-details-list.tsx` | added | Renders `GameDetailsCard` for each winning `SessionGameSnapshot` |
| `apps/web/src/components/go-force/facilitator-session.tsx` | modified | Rendered `FinalBallotConfetti`, `PackCloseConfetti` (with `displayedPack`), and `WinnerDetailsList` |
| `apps/web/src/components/go-force/player-session.tsx` | modified | Rendered `FinalBallotConfetti`, `PackCloseConfetti` (with `displayedPack`), and `WinnerDetailsList` |
| `apps/web/tests/unit/go-force/tcg-pack-stage.test.tsx` | modified | Added assertion for green/red closed-pack card and badge classes |
| `apps/web/tests/unit/go-force/final-ballot-confetti-and-winner.test.tsx` | added | Added unit tests for `FinalBallotConfetti` and `WinnerDetailsList` |

## Tests Added or Updated

- `apps/web/tests/unit/go-force/tcg-pack-stage.test.tsx` — pins down green (`border-success-line`, `bg-success-bg`, `text-success-ink`) and red (`border-red`, `bg-danger-bg`, `text-danger-ink`) classes on closed pack cards.
- `apps/web/tests/unit/go-force/final-ballot-confetti-and-winner.test.tsx` — verifies `FinalBallotConfetti` (`final_ballot` → `complete`), `PackCloseConfetti` (fires on pack close only when at least one card advances, not when all are eliminated or mounted already closed), and `WinnerDetailsList` (`GameDetailsCard` metadata).

## Local Verification

- Commands run:
  - `npm --prefix apps/web run typecheck` → passed (`tsc --noEmit`, exit code 0)
  - `npm --prefix apps/web run test:unit -- tests/unit/go-force/` → 30 test files, 135 tests passed
  - `npm --prefix apps/web run lint -- ...` → passed (exit code 0)

## Deviations from Assessment

None.

## Follow-ups

- Visual/manual check in light and dark themes during a live pack close and final ballot close.
