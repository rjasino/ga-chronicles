# Feature Specification: Go Force v2 TCG Pack Selection

**Feature Branch**: `[017-go-force-tcg-packs]`

**Created**: 2026-12-02

**Completed**: 2026-12-03

**Status**: Done

**Input**: User description: "Overhaul the live Go Force Game of the Year process using a TCG booster-pack draw mechanic across three rounds, configurable pack sizes and round Go budgets (defaulting to 10/5/2 cards per pack and 3/2/1 Go votes), open self-join for signed-in users, self-service Active/Away status for come-and-go participants, standalone web viewing with optional audio cues, removal of Wheel of Names and the 80% global completion block, TCG card presentation with a quick-inspect details modal, and pack-by-pack round history on the published results page."

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Run a live TCG pack-opening GOTY session (Priority: P1)

The game master runs a three-round live Game of the Year selection by opening randomized packs of eligible games one pack at a time. Each active participant views the revealed game cards, spends `go` votes across packs within their round budget, locks in their pack choices, and advances surviving titles toward the final ballot.

**Why this priority**: Replacing 85 individual spins with shared multi-card packs is the core improvement that makes a full-year selection fast, engaging, and practical for a live show.

**Independent Test**: Create a session with 85 eligible games and default settings (`10/5/2` cards per pack, `3/2/1` `go` budgets), play through all packs in Rounds 1, 2, and 3 until finalists emerge, complete the final ballot, and verify that advancing games, pack history, and GOTY winner(s) match the voting rules.

**Acceptance Scenarios**:

1. **Given** a live round has remaining undrawn games, **When** the game master opens the next pack, **Then** up to the configured round pack size of previously undrawn games are randomly drawn, revealed with a pack-opening presentation, and immediately opened for participant voting.
2. **Given** the remaining games in a round are fewer than the round's pack size, **When** the game master opens the final pack of that round, **Then** all remaining games in the round's pool are drawn into that final pack.
3. **Given** an open pack in a round, **When** an active participant selects `go` on zero or more cards (up to their remaining round `go` budget) and locks in their choices, **Then** their `go` selections are recorded privately while unselected cards in that pack default to pass (`no-go`).
4. **Given** an open pack where a participant has already locked in, **When** that participant chooses to edit their choices before the pack closes, **Then** they can unlock and update their `go` selections within their remaining round budget.
5. **Given** an open pack, **When** every active participant locks in, the game master closes the pack manually, or an enabled pack timer expires, **Then** the pack closes, cards with at least one `go` vote advance to the next round (or become finalists in Round 3), cards with zero `go` votes are eliminated, and all participants see who championed each advancing card.
6. **Given** a round finishes with all games drawn and at least one advancing game, **When** Round 1 or Round 2 completes, **Then** unused `go` votes for that round are forfeited and the next round uses only the advancing games; **When** Round 3 completes with finalists, **Then** the session transitions to the final ballot.
7. **Given** a round finishes with zero advancing games, **When** the final pack of Round 1 or Round 2 closes, **Then** the session ends without a GOTY result (stopped with no finalists).
8. **Given** the final ballot is open, **When** active participants submit one finalist selection with an optional remark and the ballot closes (manually, by timer, or when all active participants submit) with at least one vote, **Then** the finalist(s) with the highest vote count are recorded as GOTY winner or co-winners without requiring a global percentage threshold.

---

### User Story 2 - Join openly and step in or away mid-session (Priority: P1)

Any signed-in user can join an open session directly without waiting for manual roster pre-registration, and participants can toggle themselves between Active and Away as they come and go during the live event.

**Why this priority**: Open self-join removes the "not everyone can vote" barrier, and Active/Away tracking ensures participants who step away never stall pack auto-close or block session completion.

**Independent Test**: Start a live session, have a new signed-in user self-join mid-pack, have another participant toggle Away before locking in, and verify that lock-in progress, pack auto-close, round `go` budgets, and Round 3 completion reflect only Active participants.

**Acceptance Scenarios**:

1. **Given** a session in the ready, live, or final-ballot stage with open self-join enabled, **When** a signed-in user who is not yet on the roster chooses to join the session, **Then** they are added as an Active participant and can immediately vote on the currently open pack or final ballot.
2. **Given** the game master or an admin disables open self-join on a session, **When** a non-roster user views the session, **Then** the self-join action is unavailable while existing participants continue normally.
3. **Given** a participant on the roster needs to step away or returns, **When** the participant (or the game master/admin) toggles their status between Active and Away, **Then** Away participants are excluded from active lock-in counts, auto-close checks, and Round 3 minimum `go`-voter checks, and returning to Active while a pack is open lets them vote on that pack.
4. **Given** an open pack where all remaining Active participants have already locked in, **When** the last unlocked Active participant switches to Away, **Then** the pack evaluates auto-close and closes immediately if all remaining Active participants are locked in.
5. **Given** a participant joins mid-round or returns from Away after earlier packs closed, **When** they vote in subsequent packs of that round, **Then** they receive that round's configured `go` budget (minus any `go` votes they already spent in that round) and are not penalized for packs closed before they joined or while Away.

---

### User Story 3 - Follow the show standalone without Discord & inspect TCG cards (Priority: P2)

Participants outside the Discord channel and signed-in spectators can follow the live session purely through the web interface, inspect compact TCG game cards for details and trailers, and hear optional sound cues when packs open or close.

**Why this priority**: The event must be enjoyable and fully understandable for voters and viewers who are not in live voice chat, without cluttering a 10-card screen.

**Independent Test**: Open a live session as a signed-in spectator (not yet joined as a voter) and as an active voter without voice chat, trigger pack open and close actions, inspect a card's detail modal, toggle reduced motion and audio mute, and verify live state, card details, and cues work independently.

**Acceptance Scenarios**:

1. **Given** a signed-in user visits an active session before joining the voter roster, **When** the game master opens and closes packs, **Then** the user can watch live pack reveals, timers, lock-in progress (`locked / active`), and round outcomes in real time and click to join as a voter if self-join is open.
2. **Given** a pack is open on screen, **When** a user views the card grid, **Then** each card displays its cover artwork (or stylized fallback), title, primary genre, release date, developer, and an inspect/trailer trigger; **When** the user activates the inspect trigger, **Then** a detail view displays full genres, publisher, platforms, release date, and trailer link without leaving the session.
3. **Given** a round pack opens or closes, **When** a participant has audio cues enabled, **Then** a subtle notification chime plays on state transitions and can be muted or unmuted at any time.
4. **Given** a user has reduced-motion preferences enabled, **When** a pack opens or cards flip, **Then** card reveals resolve immediately without distracting motion animations.

---

### User Story 4 - Configure pack rules and review pack-by-pack results (Priority: P2)

Admins configure default pack sizes, round `go` budgets, and timer behavior globally and can override pack sizes and `go` budgets per session when creating a session. After the session finishes, the published results page presents the GOTY winner(s), final ballot remarks, and full pack-by-pack round history.

**Why this priority**: Configurable pack sizes and `go` budgets let organizers adapt to different group sizes and annual game counts, while pack-by-pack history preserves the narrative of how each game reached GOTY.

**Independent Test**: Update admin defaults, create a session with custom per-session pack sizes and `go` limits, complete the session, publish results, and verify the results page renders both the new pack-by-pack breakdown and previously completed legacy sessions cleanly.

**Acceptance Scenarios**:

1. **Given** an authorized admin is on the Go Force admin settings view, **When** they configure default pack sizes for Rounds 1–3 (default `10 / 5 / 2`), default `go` limits for Rounds 1–3 (default `3 / 2 / 1`), and pack timer defaults (manual/auto-close by default, with optional countdown duration), **Then** new sessions inherit those defaults.
2. **Given** an admin is creating a new Go Force session, **When** they override the pack sizes or `go` limits for that session before creating it, **Then** the created session uses those session-specific values without altering global defaults or past sessions.
3. **Given** a pack-based session completes its final ballot and the admin publishes its results, **When** a viewer opens the results page, **Then** it displays the GOTY winner(s), final ballot vote totals and remarks, and each round's pack-by-pack draws showing which games advanced and who voted `go` for each.
4. **Given** a legacy single-selection session exists from before the TCG pack overhaul, **When** a viewer opens that legacy session's published results page, **Then** its historical selection results remain readable without error.

---

### Edge Cases

- What happens when `0` games advance from Round 1 or Round 2? The session ends immediately with no finalists so a fresh session can be started.
- What happens when Round 1 or Round 2 advances fewer games than the next round's configured pack size (e.g., 3 games enter Round 2 when pack size is 5)? The next round draws all advancing games into a single pack.
- What happens when a player spends all their `go` votes before later packs in the round open? They can still view remaining packs and click **Lock In / Pass Pack** with zero `go` votes so they never block auto-close.
- What happens if no Active participants submit a final ballot before the game master tries to close the final ballot? Closing with zero submitted final ballot votes cannot declare a winner and informs the facilitator until at least one vote is submitted (or the session is left incomplete).
- What happens if all participants toggle to Away while a pack is open? The pack remains open under manual or timer control until at least one participant returns to Active and locks in or the game master closes the pack manually.
- What happens if the game master opens a Round 2 or Round 3 pack in presenter "Flip 1-by-1" mode? Unflipped cards remain face-down on the shared presenter screen until flipped, while individual voters' choices remain hidden until the pack closes.
- What happens when a game in the eligible snapshot lacks cover art or a trailer link? The TCG card renders a clean placeholder cover and omits the trailer link gracefully.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The system MUST replace per-game roulette and external Wheel of Names selection with shared, randomized multi-card packs drawn by the game master from each round's remaining undrawn game pool without duplicate draws within a round.
- **FR-002**: The system MUST allow an authorized admin to configure global default pack sizes per round (defaulting to `10` in Round 1, `5` in Round 2, `2` in Round 3) and global default `go` limits per round (defaulting to `3` in Round 1, `2` in Round 2, `1` in Round 3), and MUST allow overriding both per session at session creation.
- **FR-003**: When a round's remaining game pool is smaller than its configured pack size, the system MUST draw all remaining games into the round's final pack.
- **FR-004**: Opening a pack MUST reveal its drawn cards and immediately allow active participants to vote on cards in that pack; Rounds 2 and 3 MUST additionally support an optional presenter mode to step through card flips one by one on the facilitator view.
- **FR-005**: Inside an open pack, each active participant MUST be able to select `go` on zero or more cards up to their remaining `go` budget for that round, lock in their choices (with unselected cards treated as pass/`no-go`), and edit/unlock their choices until the pack closes.
- **FR-006**: Individual participants' pack votes MUST remain hidden from other participants and spectators while the pack is open, while live lock-in progress (`locked / active`) is visible; once the pack closes, each card's `go` voters and advancement outcome MUST be visible.
- **FR-007**: A pack MUST close when the game master closes it manually, when an enabled countdown timer expires, or automatically as soon as all currently Active participants have locked in.
- **FR-008**: A game MUST advance to the next round (or become a finalist in Round 3) if and only if at least one `go` vote is recorded for it in that pack; zero advancing games at the end of Round 1 or Round 2 MUST end the session without a GOTY result.
- **FR-009**: Pack voting timers MUST default to manual close (plus auto-close on full active lock-in), with an optional configurable timer duration when timed mode is enabled.
- **FR-010**: The system MUST allow any signed-in user to self-join a ready, live, or final-ballot session via the Go Force page or session link when self-join is enabled, and MUST allow the game master or an admin to toggle self-join open or closed during a session.
- **FR-011**: Participants MUST be able to toggle their own `Active` / `Away` status during a session, and the game master or an admin MUST be able to toggle any participant's `Active` / `Away` status.
- **FR-012**: Only participants currently marked `Active` MUST be counted in pack lock-in progress, auto-close triggers, final ballot auto-close, and Round 3 minimum `go`-voter requirements; switching to `Away` mid-pack MUST re-evaluate auto-close immediately.
- **FR-013**: The system MUST NOT block session completion with a global 80% vote-completion threshold; closing the final ballot with at least one submitted finalist vote MUST complete the session and record the highest-voted finalist(s) (including co-winners on ties) as GOTY winner(s).
- **FR-014**: Signed-in users who have not joined the voter roster MUST be able to view live session progress (open packs, reveals, lock-in progress, and results) as spectators and join as a voter if self-join is enabled.
- **FR-015**: The live session interface MUST present each drawn game as a TCG-style card showing cover art (or fallback), title, primary genre, release date, and developer, plus an inspect trigger opening full metadata (publisher, platforms, all genres) and trailer link, alongside muteable audio cues on pack transitions and respect for user reduced-motion preferences.
- **FR-016**: The published Go Force results page MUST display GOTY winner(s), final ballot vote totals and remarks, and pack-by-pack round history (drawn cards, `go` voters, and advancement outcomes) for pack-based sessions, while continuing to display previously completed legacy sessions accurately.

### Key Entities _(include if feature involves data)_

- **Go Force Configuration**: Global default settings (pack sizes per round, `go` limits per round, timer defaults, page visibility) inherited by newly created sessions unless overridden at creation.
- **Go Force Session**: A live GOTY event with per-session pack sizes, per-round `go` limits, self-join toggle, completion state, and an immutable snapshot of eligible games.
- **Session Participant**: A signed-in user on a session's roster with a display-name snapshot, join order, and live `Active` / `Away` status.
- **Round**: One of three elimination stages (`1`, `2`, `3`) with its configured pack size, `go` vote limit, active game pool, and status.
- **Pack**: A randomized batch of games drawn within a round, tracking pack order, open/close timestamps, optional voting deadline, and drawn cards.
- **Pack Card**: A single game assigned to a specific pack slot, tracking card order and final advancement outcome (`pending`, `advanced`, or `eliminated`).
- **Pack Vote & Lock-In**: A participant's `go` selections within a pack and whether that participant has locked in their pack submission.
- **Final Ballot & Result**: Each participant's single finalist selection with optional remark, plus the published GOTY winner(s) and round/pack history.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: An 85-game Round 1 completes in 9 or fewer pack openings (at default 10-card packs), reducing Round 1 facilitation steps by at least 85% compared to 85 individual draws.
- **SC-002**: 100% of active participants in acceptance tests can self-join a live session and cast a vote on the currently open pack or final ballot within 15 seconds without admin roster intervention.
- **SC-003**: When one or more participants switch to `Away` mid-session, 100% of remaining packs auto-close cleanly upon full lock-in of `Active` participants and the session completes normally with a GOTY winner whenever at least one final ballot vote is submitted.
- **SC-004**: 100% of live state updates (pack opened, lock-in count updated, pack closed, participant joined or toggled Active/Away) propagate to connected participant and spectator screens within 2 seconds without manual refresh.
- **SC-005**: Participants can scan a 10-card Round 1 pack and inspect full game metadata and trailers without leaving the live voting view, and users with reduced motion enabled experience zero disruptive flip/rip animations.
- **SC-006**: 100% of completed pack-based sessions and legacy selection-based sessions render accurate winners, remarks, and round history on the published results page.

## Assumptions

- Existing site sign-in remains the identity mechanism; unauthenticated visitors must sign in before viewing live sessions or voting.
- Only one active Go Force session per GOTY year runs at a time, preserving existing session-uniqueness rules.
- Random pack drawing uses unbiased server-side shuffling; no third-party wheel or external randomness service is required.
- Existing annual eligible game metadata fields (cover art, genre, developer, publisher, platforms, release date, trailer link) remain the data source for session game snapshots.
- Pack-opening audio cues use lightweight browser audio chimes that degrade silently if blocked by browser autoplay policies.
