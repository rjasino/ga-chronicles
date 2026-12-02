# Quickstart & Validation Guide: Go Force v2 TCG Pack Selection

**Feature**: `017-go-force-tcg-packs`  
**Date**: 2026-12-02

## Prerequisites

- Node.js `>=24 <25` and `npm` dependencies installed in `apps/web`
- Local Supabase CLI running (`npm run supabase:start` from `apps/web`)
- Local database migrated and reset with `0019_go-force-tcg-packs.sql` applied

From `apps/web`:

```bash
npm run supabase:reset
npm run dev
```

## Automated Validation Commands

Run from `apps/web`:

```bash
# Typecheck & lint
npm run typecheck
npm run lint

# Unit tests (pack shuffle, configurable rules, actions, TCG UI components)
npm run test:unit

# Database pgTAP tests (RLS privacy, self-join, Active/Away auto-close, pack completion)
npm run test:database

# Browser E2E & accessibility checks
npm run test:e2e
npm run test:a11y
```

## End-to-End Verification Scenarios

### Scenario 1: Configurable Defaults & Per-Session Overrides (US4)
1. Sign in as an admin and navigate to `/admin/go-force`.
2. Verify default pack sizes (`10 / 5 / 2`), default `go` limits (`3 / 2 / 1`), default open self-join (`enabled`), and timer defaults (manual/auto-close, `60s` when timed).
3. Create a new session with `85` eligible games (testing both default values and a custom session override, e.g., `12 / 4 / 2` and `4 / 2 / 1`), and verify `go_force_rounds` captures the session-specific values without altering global defaults.
4. Confirm no Wheel of Names controls or fallback toggles appear anywhere in admin or facilitator views.

### Scenario 2: 85-Game Round 1 Pack Flow & Auto-Close (US1)
1. Start the session on `/admin/go-force/sessions/[sessionId]`.
2. Open Pack 1 (`10` cards drawn, `75` remaining in Round 1 deck); confirm the pack-rip and staggered card-flip animation plays (or resolves instantly with `prefers-reduced-motion: reduce`) and voting opens immediately.
3. On ~5 active player screens (`/go-force/session/[sessionId]`), verify each player can select `go` on cards up to their Round 1 budget, unlock/edit before close, and lock in (with unpicked cards treated as pass/`no-go`).
4. Verify individual selections are hidden on the facilitator screen and other players' screens while open, showing only `locked / active` progress.
5. Once the final Active player locks in, confirm the pack auto-closes immediately, cards with `>= 1` `go` show champion names and advance, and `0`-`go` cards are eliminated.
6. Repeat through Pack 9 (confirming the final pack draws the remaining `5` cards) and verify Round 2 starts with only advancing titles.
7. In Rounds 2 & 3, verify the optional facilitator **Flip 1-by-1** presenter toggle works without affecting vote integrity.

### Scenario 3: Open Self-Join, Active/Away Come-and-Go, & No 80% Block (US2)
1. Have a signed-in user not on the initial roster visit `/go-force` and click **Join Session** while Pack 2 is open. Confirm they join immediately as Active and can vote on Pack 2.
2. Have an existing participant toggle to **Away** before locking in on an open pack where all other Active participants are already locked in; confirm the pack auto-closes immediately.
3. Have a participant toggle back to **Active** on a subsequent pack and verify their remaining round `go` budget is intact with no penalty for packs closed while Away.
4. Toggle **Self-join closed** on the facilitator view and confirm non-rostered users can watch as spectators but cannot join as voters.
5. Advance to Final Ballot with active voters, submit at least one finalist vote (even if overall historical participation is under 80%), close the Final Ballot, and confirm the session reaches `complete` and declares GOTY winner(s).

### Scenario 4: Standalone Spectator View, Card Inspection, & Audio Cues (US3)
1. Open `/go-force/session/[sessionId]` as a signed-in user who has not joined the roster.
2. Confirm live pack openings, timers, lock-in counts, and pack reveals update within 2 seconds without manual refresh.
3. Click **Inspect / Trailer** on a TCG card; verify full genres, publisher, platforms, exact release date, and YouTube trailer link render in the modal without leaving the session.
4. Enable/mute the audio cue toggle and verify chime triggers on pack open/close transitions without console errors when autoplay is blocked.

### Scenario 5: Pack-by-Pack & Legacy Results Page (US4)
1. Publish the completed session's results from `/admin/go-force`.
2. Visit `/go-force/results/[sessionId]` and verify GOTY winner(s), Final Ballot tally and remarks, and Round 1–3 pack-by-pack draws + champions render accurately.
3. Open a legacy `'selections'` session's `/go-force/results/[sessionId]` page and verify historical results remain readable without error.
