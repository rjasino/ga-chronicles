# Feature Specification: Go Force GOTY Call Mechanic

**Feature Branch**: `[018-goty-call-mechanic]`

**Created**: 2026-12-03

**Completed**: 2026-12-03

**Status**: Done

**Input**: User description: "Read docs/go-force-goty-call-mechanic.md and docs/go-force-v2-tcg-pack-plan.md to implement a new mechanics in the game."

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Secretly place and resolve a GOTY Call during pack voting (Priority: P1)

Every participating voter starts a Go Force session with one unused **GOTY Call** token. While a pack is open in Rounds 1, 2, or 3, an Active voter with an unused token can secretly attach their Call to one card they are voting `Go` on. When the pack closes, all Calls submitted for that pack are revealed and resolved together: a lone Call succeeds and awards a **GOTY Endorsement** to that game, while two or more Calls in the same pack clash and are all canceled with tokens refunded.

**Why this priority**: The pack-level Call and solo-vs-clash reveal is the core social and strategic loop of the mechanic, creating tension in every pack reveal without altering `Go`/`No-go` advancement rules.

**Independent Test**: Start a live TCG pack session with at least two Active voters, test submitting a lone Call in one pack (verifying token spend and Endorsement award) and simultaneous Calls in another pack (verifying clash, cancellation, and token retention), and confirm pack advancement and `Go` budgets remain unchanged.

**Acceptance Scenarios**:

1. **Given** an Active voter has an unused GOTY Call token and an open pack, **When** they vote `Go` on a card and attach their GOTY Call to that card before locking in, **Then** the Call is saved privately with their pack submission without consuming an extra `Go` from their round budget.
2. **Given** an Active voter has attached a Call to a card in an open pack, **When** they unlock or edit their pack submission before the pack closes (including switching the Call to another `Go` card, withdrawing the Call, or removing `Go` from the Called card), **Then** the Call updates or clears accordingly so no Call ever remains on a card without a `Go` vote.
3. **Given** an open pack where exactly one Active voter included a GOTY Call in their closing submission, **When** the pack closes, **Then** the Call succeeds, that voter's token is permanently spent for the session, and the chosen game receives one GOTY Endorsement.
4. **Given** an open pack where two or more Active voters included a GOTY Call (whether on the same card or different cards), **When** the pack closes, **Then** all Calls in that pack clash and are canceled, no Endorsements are awarded, and all callers retain their unused tokens for later packs or the Final Ballot.
5. **Given** a voter whose GOTY Call token is already spent, **When** they view subsequent open packs or the Final Ballot, **Then** they cannot submit another Call.
6. **Given** a spectator (not joined as a voter) or an Away participant, **When** a pack is open, **Then** they cannot submit a GOTY Call; if a previously Active voter switches to Away before pack close, their Call is included in the close resolution only if their pack submission is included under existing Active/Away close rules.

---

### User Story 2 - Carry Endorsements through rounds and resolve Final Ballot Calls (Priority: P1)

Any GOTY Endorsement earned in Rounds 1–3 stays attached to its game through later rounds and adds one bonus point per Endorsement to that game's Final Ballot tally if it reaches the finale. At the Final Ballot, any Active voter who still holds an unused GOTY Call token may make one final Call for any finalist—independently of their ordinary ballot vote—resolved under the same solo-success / multi-Call-clash rule when the Final Ballot closes.

**Why this priority**: Without Endorsement carry-over and Final Ballot resolution, earned Endorsements have no effect on the GOTY outcome and players who save their token have no final payoff.

**Independent Test**: Advance a game with one or more Endorsements to the Final Ballot alongside unendorsed finalists, have a remaining token-holder submit a Final Ballot Call on a different finalist than their ordinary ballot vote, close the Final Ballot, and verify that solo Calls add one bonus point, clashing Calls refund, eliminated Endorsements grant zero points, and ties on the combined tally produce co-winners.

**Acceptance Scenarios**:

1. **Given** a game received one or more GOTY Endorsements in earlier rounds and advances to the Final Ballot, **When** the Final Ballot closes, **Then** each Endorsement on that finalist adds one bonus point to its final combined tally.
2. **Given** a game received a GOTY Endorsement in an earlier round but is eliminated before reaching the Final Ballot, **When** the game is eliminated and the session later concludes, **Then** the Endorsement awards no final points and the original caller's token remains spent.
3. **Given** an Active voter still has an unused GOTY Call token when the Final Ballot is open, **When** they submit a Final Ballot Call for any finalist (the same as or different from their ordinary ballot choice), **Then** the Call is recorded privately until the Final Ballot closes and can be edited or withdrawn while the ballot remains open.
4. **Given** the Final Ballot closes with exactly one Final Ballot Call submitted, **When** final tallies are calculated, **Then** that Call succeeds, the caller's token is spent, and the targeted finalist receives one additional bonus point in the combined tally.
5. **Given** the Final Ballot closes with two or more Final Ballot Calls submitted, **When** final tallies are calculated, **Then** all Final Ballot Calls clash and are canceled, no bonus points are added from the Final Ballot, and no Final Ballot tokens are marked spent.
6. **Given** two or more finalists are tied for the highest combined tally (ordinary ballot votes plus Endorsement bonus points), **When** the session winner is determined, **Then** GOTY Endorsements do not act as a tie-breaker and all tied top finalists are declared co-winners.

---

### User Story 3 - Display live Call reveals, Endorsement badges, and results breakdown (Priority: P2)

During live pack closes and on the published results page, participants and spectators can clearly see when Calls succeed or clash, which games hold GOTY Endorsements, and how ordinary ballot votes and Endorsement bonus points combine to determine the GOTY winner(s).

**Why this priority**: Clear visibility into reveals, Endorsement counts, and separate vs. combined final tallies ensures the mechanic is easy to understand and explain to both live participants and post-event readers.

**Independent Test**: Complete a session containing both a successful Call and a clashing Call (including an Endorsement on an eliminated game and one on a finalist), then inspect the live pack reveal, finalist cards, and published results page to verify that reveal outcomes, Endorsement counts, separate tallies, and history entries are accurate.

**Acceptance Scenarios**:

1. **Given** a pack or Final Ballot closes with one or more Calls, **When** the reveal is shown to participants and spectators, **Then** the interface displays the outcome (success or clash), the targeted game(s), and caller names (subject to the session's existing vote-reveal privacy policy).
2. **Given** a game has earned one or more GOTY Endorsements, **When** that game appears in subsequent rounds or on the Final Ballot, **Then** its card displays its current GOTY Endorsement count.
3. **Given** a session has completed, **When** anyone views the published results page, **Then** each finalist's ordinary ballot total, GOTY Endorsement bonus points, and combined total are shown separately, alongside the Call reveal history (pack or Final Ballot, caller, target game, and outcome) including any successful Endorsements on games eliminated earlier.

---

### Edge Cases

- **Double submission or reconnect**: If a voter reconnects or submits multiple times for the same open pack or Final Ballot, the system preserves at most one active Call per voter for that open pack/ballot and enforces at most one successful Call per voter for the entire session.
- **Removing `Go` from a Called card**: If a voter attaches a Call to a card and then toggles `Go` off for that card before locking in (or unlocks to remove `Go`), the Call on that card is automatically cleared so a Call never exists without a matching `Go` vote.
- **Pack closes with 0 Calls**: Pack closes normally with no Call reveal effect and no tokens spent.
- **Mid-session self-join**: A signed-in user who joins a live or final-ballot session via open self-join starts with one unused GOTY Call token, just like initial participants.
- **Pack-level immunity**: A GOTY Endorsement does not cause a card to advance if it receives zero `Go` votes in a later round; `Go` voting rules remain the sole determinant of round advancement.
- **Session stops with no finalists**: If a session ends early as `stopped_no_finalists`, any spent tokens remain recorded in session history and no Final Ballot occurs.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: System MUST grant every participating voter in a Go Force session exactly one unused **GOTY Call** token at the time they join the session.
- **FR-002**: System MUST allow an Active voter with an unused GOTY Call token to attach at most one secret Call to a card in an open pack, provided the voter is also voting `Go` on that same card.
- **FR-003**: System MUST prevent spectators, Away participants, and voters whose GOTY Call token is already spent from submitting a GOTY Call.
- **FR-004**: System MUST NOT deduct a `Go` vote from a voter's round `Go` budget when they attach a GOTY Call.
- **FR-005**: System MUST keep all submitted GOTY Calls hidden from other participants and spectators until the pack (or Final Ballot) closes.
- **FR-006**: Voters MUST be able to edit, move (to another `Go` card), or withdraw their GOTY Call while the pack or Final Ballot remains open, and removing a `Go` vote from a Called card MUST automatically clear the Call on that card.
- **FR-007**: When an open pack closes, the system MUST resolve all included GOTY Calls together:
  - Zero Calls: no effect.
  - Exactly one Call: mark that Call as succeeded, permanently spend that voter's GOTY Call token for the session, and add one **GOTY Endorsement** to the targeted game.
  - Two or more Calls (regardless of whether they target the same or different cards): mark all Calls in that pack as clashed, award no Endorsements, and leave all callers' tokens unused.
- **FR-008**: System MUST evaluate an Away voter's locked Call at pack close using the same Active/Away inclusion rules as their pack `Go` submission.
- **FR-009**: System MUST carry each game's accumulated GOTY Endorsements forward into subsequent rounds and the Final Ballot without altering pack advancement rules or protecting the game from elimination.
- **FR-010**: If a game with one or more GOTY Endorsements is eliminated before the Final Ballot, its Endorsements MUST NOT award any final points, and the callers' spent tokens MUST NOT be refunded.
- **FR-011**: During an open Final Ballot, the system MUST allow any Active voter with an unused GOTY Call token to attach one secret Call to any finalist, independent of their ordinary Final Ballot vote.
- **FR-012**: When the Final Ballot closes, the system MUST resolve all Final Ballot Calls using the same solo-success / multi-Call-clash rules as pack closes, adding one bonus point for a lone successful Call.
- **FR-013**: System MUST calculate each finalist's combined final tally as `ordinary ballot votes + GOTY Endorsements` and determine winner(s) by highest combined tally, preserving co-winners on ties without using Calls or Endorsements as tie-breakers.
- **FR-014**: System MUST record a reveal history entry for every resolved Call containing the stage/pack (or Final Ballot), caller, target game, and outcome (`success` or `clash`), and display live reveal outcomes and caller names subject to the session's existing vote-reveal privacy policy.
- **FR-015**: The published results view MUST display each finalist's ordinary ballot total, GOTY Endorsement bonus count, and combined total separately, along with successful Endorsements and their source round/pack in the session history.
- **FR-016**: System MUST enforce idempotency across reconnects and repeated submissions so a voter has at most one active Call per open pack/ballot and at most one spent GOTY Call token per session.

### Key Entities _(include if feature involves data)_

- **GOTY Call Token**: Per-participant, per-session single-use resource (`unused` or `spent`), initialized to `unused` when a user joins a session as a voter.
- **GOTY Call Submission**: A voter's secret Call attached to a specific game within a specific open pack (with a matching `Go` vote) or within the open Final Ballot, mutable until close and resolved at close as `success` or `clash`.
- **GOTY Endorsement**: A persistent bonus point marker awarded to a specific game in a session when a GOTY Call on that game succeeds, carried across rounds and added to the game's Final Ballot tally if it reaches the finale.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Active voters with an unused token can attach, change, or withdraw a GOTY Call in a single interaction within the existing pack or Final Ballot voting flow without slowing down pack lock-in.
- **SC-002**: 100% of pack and Final Ballot closes resolve Calls accurately according to the solo-success / multi-Call-clash rule, with zero cases of a voter spending more than one token per session or a clashing Call spending a token.
- **SC-003**: 100% of Final Ballot results accurately display ordinary ballot votes, Endorsement bonuses, and combined totals separately, with combined totals matching `ordinary votes + surviving Endorsements`.
- **SC-004**: Spectators and voters can identify whether a pack reveal had no Calls, a successful Call, or a clash—and see Endorsement counts on surviving cards—without external voice-chat explanation.

## Assumptions

- **Uncapped Endorsement stacking**: Successful Endorsements on the same game stack without a per-game cap for the initial release (as recommended in [docs/go-force-goty-call-mechanic.md](docs/go-force-goty-call-mechanic.md)).
- **Caller name visibility**: Caller names are shown at pack/ballot reveal and in results history, subject to the session's existing vote-reveal privacy policy.
- **Additive bonus only**: A successful Call adds one bonus point to the Final Ballot combined tally and never acts as a tie-breaker; tied top combined totals remain co-winners.
- **No token refund on elimination**: If a game with a successful Endorsement is eliminated before the Final Ballot, the caller's token remains spent.
- **Builds on Go Force v2 TCG Packs**: This feature extends the existing TCG pack voting, Active/Away roster, open self-join, and Final Ballot flows implemented in `017-go-force-tcg-packs`.
