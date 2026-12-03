# Go Force v2 Plan: TCG Pack Edition

**Created:** 2026-12-02  
**Status:** Design Aligned (Ready for Specification & Implementation Planning)

## 1. Background & Problems Solved

During the prior live Game of the Year run (85 eligible games, ~5 active players), the original Go Force v1 flow caused four major bottlenecks:

1. **Slow Round 1 pacing:** 85 individual roulette spins and per-game votes created an exhausting marathon in Round 1.
2. **Rigid roster & abstention penalties:** Players who came and went stayed counted in expected votes, dragging down the 80% global completion threshold (`incomplete_vote_threshold`) and blocking Round 3 completion.
3. **Restricted voting access:** Only accounts manually pre-added to the session roster by an admin or game master could vote.
4. **Discord-dependent coordination:** Fast 10-second timers and minimal on-screen stage cues assumed every participant was in the Discord voice channel watching a shared stream.

---

## 2. Agreed Go Force v2 Design

### 2.1 Core TCG Booster Pack Mechanics

- **Shared GM-opened packs:** Instead of spinning one game at a time, each round shuffles the remaining round pool on the server using built-in cryptographic randomness (`node:crypto` Fisher-Yates shuffle) and deals cards in shared packs opened by the Game Master (GM).
- **Wheel of Names removed:** External Wheel of Names integration and its fallback toggle are dropped in favor of built-in CSPRNG pack draws and an in-app TCG pack-opening presentation.
- **Configurable pack sizes & `Go` budgets:**
  - Global defaults live in Go Force Admin Settings (`go_force_page_settings`):
    - **Pack sizes:** Round 1 = **10 cards**, Round 2 = **5 cards**, Round 3 = **2 cards** (uneven remainders form the round's final pack, e.g., 85 games in Round 1 = eight 10-card packs + one 5-card pack).
    - **`Go` budgets per player:** Round 1 = **3 `Go`**, Round 2 = **2 `Go`**, Round 3 = **1 `Go`**.
  - Both pack sizes and `Go` budgets can be overridden per session on session creation.
- **Auto-flip & immediate voting:**
  - When the GM opens a pack, all screens play a ~1.5–2s pack-rip and staggered card-flip animation (respecting `prefers-reduced-motion`) and open voting immediately.
  - Rounds 2 and 3 also offer an optional **Flip 1-by-1** presenter mode for live commentary.
- **Fast pack voting & auto-close:**
  - Inside an open pack, players toggle **`Go`** on the cards they want to save (up to their remaining round `Go` budget). Unselected cards in that pack default to pass/`no-go`.
  - Players click **Lock In** (or **Pass Pack** with 0 `Go`s) and may unlock/edit their choices while the pack remains open.
  - The pack **auto-closes immediately** once all **Active** players have locked in—or when the GM closes it manually or an optional countdown timer expires.
  - **Timer defaults:** Manual close + auto-close on full active lock-in by default; optional configurable timer (e.g., 60s default if enabled, or per-round override) when timed mode is turned on.
- **Advancement & completion rules:**
  - Any card receiving **1+ `Go`** vote advances to the next round.
  - If **0** games advance from Round 1 or Round 2, the session stops as `stopped_no_finalists`.
  - The **80% global completion gate is removed**: any closed Final Ballot with `>= 1` submitted vote completes the session and declares GOTY winner(s) (including co-winners on ties). Round 3 minimum `Go`-voter checks apply only to **Active** players.

### 2.2 Expected Pacing Example (85 Games, ~5 Players)

| Stage | Starting Pool | Cards / Pack | Packs Opened | Default `Go` / Player | Typical Survivors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Round 1** | 85 games | 10 *(9th pack = 5)* | 9 packs | 3 `Go` | ~10–15 games *(max 15)* |
| **Round 2** | ~10–15 games | 5 | 2–3 packs | 2 `Go` | ~5–8 games *(max 10)* |
| **Round 3** | ~5–8 games | 2 | 3–4 packs | 1 `Go` | 2–5 Finalists |
| **Final Ballot** | 2–5 Finalists | All Finalists | 1 ballot | 1 vote + remark | Winner(s) |

### 2.3 Open Self-Join, Come-and-Go Players & Standalone Web Experience

- **Open self-join:** Any signed-in site user can self-join a `ready`, `live`, or `final_ballot` session via the Go Force page or session link and immediately vote on the currently open pack or final ballot. The GM/admin can toggle self-join open or closed at any time.
- **Self-service `Active / Away` status:** Players can toggle themselves **Active** or **Away** at any time (and the GM/admin can override). Only **Active** participants count toward lock-in progress, auto-close triggers, and Round 3 minimums. Returning to Active mid-pack re-enables voting if the pack is still open; stepping Away mid-pack re-evaluates auto-close.
- **Spectator-friendly live stage & cues:** Any signed-in visitor can watch live pack openings, reveals, timers, and lock-in counts without joining as a voter first, with a clear **Join as Voter** action and muteable Web Audio chimes for pack open/close transitions so non-Discord participants stay in sync.

### 2.4 TCG Card Design & Published Results

- **Clean TCG Card Face + Quick Inspect Modal:**
  - Card front displays **Cover Art** (`3:4` with monogram fallback), **Title**, **Primary Genre**, **Release Month/Date**, **Developer**, and an **Info / Trailer** button.
  - Clicking Info/Trailer opens a Quick Inspect modal with **Publisher**, full **Genre** list, **Platforms**, exact **Release Date**, and **YouTube Trailer** link/embed—keeping 10-card Round 1 grids readable on both stream and player devices.
- **Pack-by-Pack Results Page:**
  - `/go-force/results/[sessionId]` showcases the GOTY Winner(s), Final Ballot tally and remarks, and **Pack-by-Pack Round History** showing which games appeared in each pack and who championed each card—while preserving compatibility for legacy selection-based sessions.

### 2.5 GOTY Call (Proposed Addition)

- Each participating voter gets one GOTY Call token for the whole session. During a pack vote, a voter may secretly Call one card they are voting `Go` on; a Call does not replace or consume a round `Go`.
- Calls resolve together when the pack closes. Exactly one Call succeeds, spends its token, and gives the chosen game one GOTY Endorsement. Two or more Calls in the same pack clash: all Calls are canceled, no tokens are spent, and no Endorsements are awarded.
- An Endorsement follows the game through later rounds and is worth one bonus point if that game reaches the Final Ballot. Calls made during the Final Ballot use the same solo-success / multi-Call-clash rule. Existing advancement stays unchanged, and ties on the combined final tally remain co-winners.
- See the [GOTY Call mechanic proposal](go-force-goty-call-mechanic.md) for examples, reveal behavior, playtest tuning, and remaining design questions. This mechanic is proposed and should be settled before specification and implementation planning.

---

## 3. Technical & Migration Areas (Preview for `/speckit-plan`)

- **Database (`supabase/migrations/`):**
  - Extend `go_force_page_settings` with default per-round pack sizes (`10`, `5`, `2`), default per-round `Go` limits (`3`, `2`, `1`), self-join default, and pack timer defaults; remove Wheel of Names columns/toggles where obsolete or keep clean migration path.
  - Update `go_force_rounds` constraint (`go_force_rounds_go_limit_matches_number`) to support configurable `go_limit` and `pack_size`.
  - Add `go_force_packs` + `go_force_pack_cards` (or pack grouping model) and participant lock-in tracking (`go_force_pack_lock_ins` / per-pack submissions) alongside `go_force_session_self_join_enabled` and `active` status RPCs.
  - Update close/completion RPCs to drop the 80% global threshold block, support auto-close on full active lock-in, and evaluate Round 3 minimums over Active participants only.
- **Application (`apps/web/src/features/go-force/` & `components/go-force/`):**
  - Remove `wheel-of-names-client.ts` and roulette reveal dependencies; replace with server `node:crypto` pack-draw actions and TCG pack-opening + card-flip + inspect-modal components.
  - Update `access.ts`, `rules.ts`, `session-queries.ts`, `results-queries.ts`, and `go-force` routes for open self-join, spectator viewing, Active/Away toggling, Web Audio cues, and pack-by-pack results rendering.
