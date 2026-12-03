# Quickstart & Validation Guide: Go Force GOTY Call Mechanic

**Feature**: `018-goty-call-mechanic`  
**Date**: 2026-12-03

## Prerequisites

- Node.js 24 (`apps/web` dependencies installed)
- Local Supabase CLI (`2.122.0`) running (`npm run supabase:start` / `npm run supabase:reset` in `apps/web`) for database migration & RPC verification

## 1. Automated Verification Commands

Run from `apps/web`:

```bash
# Typecheck
npm run typecheck

# Lint
npm run lint

# Unit tests (rules, schemas, actions, queries, UI components)
npm run test:unit

# Database tests (if Supabase is running locally)
npm run supabase:reset
npm run test:database
```

## 2. End-to-End Validation Scenarios

### Scenario A: Solo Pack Call Succeeds & Grants Endorsement
1. Create and start a `packs` Go Force session with at least 2 Active voters (Voter A and Voter B).
2. Open Pack 1 in Round 1. Confirm both voters see `GOTY Call: Available`.
3. Voter A selects `Go` on *Game X* and toggles `GOTY Call` on *Game X*, then clicks **Lock In**.
4. Confirm Voter B's screen does **not** reveal Voter A's pending Call while Pack 1 is open.
5. Voter B locks in `Go` votes without a Call. Pack 1 auto-closes.
6. **Expected**:
   - Pack 1 reveal banner shows Voter A's Call on *Game X* **succeeded**.
   - Voter A's token now shows `Call Used` and cannot be used in later packs or the Final Ballot.
   - *Game X* displays `1 Endorsement` in Round 2 (and Round 3 / Final Ballot if it advances).

### Scenario B: Multi-Call Clash Refunds Tokens
1. Open Pack 2 in Round 1 with Voter B and Voter C (both holding unused tokens).
2. Voter B Calls *Game Y* (with `Go`), and Voter C Calls *Game Z* (with `Go`). Both lock in.
3. **Expected**:
   - Pack 2 reveal banner shows a **Clash** between Voter B and Voter C.
   - Neither *Game Y* nor *Game Z* receives an Endorsement.
   - Both Voter B and Voter C still have `GOTY Call: Available` for later packs or the Final Ballot.

### Scenario C: `Go` Removal & Spectator/Away Guardrails
1. While a pack is open, Voter B toggles `Go` on a card, attaches their GOTY Call, then toggles `Go` off on that card.
   - **Expected**: The GOTY Call automatically clears from that card.
2. View the live pack as a signed-in Spectator (not joined) and as an Away participant.
   - **Expected**: Neither can attach a GOTY Call.

### Scenario D: Final Ballot Call & Combined Tally Results
1. Advance *Game X* (1 Endorsement) and *Game W* (0 Endorsements) to the Final Ballot.
2. Suppose ordinary Final Ballot votes are *Game W*: 2, *Game X*: 1, and Voter B (unused token) places a Final Ballot Call on *Game X* while voting for *Game W* on their ordinary ballot.
3. Close the Final Ballot.
4. **Expected**:
   - Voter B's Final Ballot Call on *Game X* succeeds (+1 Endorsement -> 2 total Endorsements on *Game X*).
   - Combined totals: *Game W* = 2 (`2 ordinary + 0 endorsements`), *Game X* = 3 (`1 ordinary + 2 endorsements`).
   - *Game X* wins GOTY; if *Game W* had 3 ordinary votes (3–3 tie), both *Game W* and *Game X* are declared **co-winners**.
   - `/go-force/results/[sessionId]` displays ordinary totals, Endorsement bonuses, combined totals, and full Call reveal history.
