# Feature Specification: Balanced Pack Distribution

**Feature Branch**: `019-balanced-pack-distribution`

**Created**: 2026-12-06

**Completed**: 2026-12-06

**Status**: Done

**Input**: User description: "I want to adjust the randomness of card pack to distribute the game awards nominees evenly. The list of games that I want to be distributed evenly are 007 First Light, Control Resonant, Grand Theft Auto VI, Phantom Blade Zero, Resident Evil Requiem, and The Legend of Zelda Ocarina of Time. Make this adjustment to randomness as configurable where I need to add games that you want to distribute evenly."

## Clarifications

### Session 2026-12-06

- Q: What does "distributed evenly" mean for the balanced games within a pack? → A: Never more than one balanced game in the same pack (e.g., 007 First Light and GTA VI must not both appear in pack #2), so each balanced game sits in its own pack. Reason: players can sabotage by spending a GOTY call to cancel another player's GOTY call when they anticipate that player's GOTY pick is in the pack; two GOTY-worthy games sharing a pack would blur this strategy. Ordinary GOTY-call cancellation rules still apply to non-balanced games.
- Q: What happens when a round has fewer packs left than listed games still undrawn? → A: The system opens an extra pack for each leftover listed game, so every game is still drawn in that round (required to advance) and no pack ever holds two listed games. In an extra pack, a player holding a GOTY call automatically applies it to that pack's listed game only if at least one player put a go vote on it; if no player put a go vote on it, the GOTY call is void.
- Q: If several players hold GOTY calls in an extra pack, do all apply? → A: Yes, all apply once someone has put a go vote on the listed game.
- Q: How does the host configure which games are distributed evenly? → A: Via a **Balanced** checkbox toggle on each row of the **Annual games** admin table (and in Add/Edit game forms). The six default nominees are pre-flagged in the database; if no games are flagged, balancing is disabled with no fallback to a hardcoded list.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Featured nominees appear evenly across packs (Priority: P1)

As the host running a Go Force session, I want the six award nominees (007 First Light, Control Resonant, Grand Theft Auto VI, Phantom Blade Zero, Resident Evil Requiem, The Legend of Zelda Ocarina of Time) to show up in opened card packs at an even rate, so that each nominee gets its own pack and a player can anticipate (and try to counter) another player's GOTY pick when that nominee's pack opens.

**Why this priority**: This is the core of the request; without it the feature delivers no value.

**Independent Test**: Open a large number of packs in a session using the default configuration and count how often each nominee appears; the counts should be near-equal.

**Acceptance Scenarios**:

1. **Given** the default balanced list of six nominees, **When** packs are opened in a round, **Then** no pack ever contains more than one balanced game.
   1b. **Given** many sessions, **When** packs are opened, **Then** each nominee is equally likely to land in any pack (no nominee is favored for early or late packs).
2. **Given** a pack is opened, **When** it is revealed, **Then** it still contains only unique games and the remaining slots are filled by the normal random draw from the rest of the eligible pool.
3. **Given** the balanced games, **When** packs are opened, **Then** pack contents remain unpredictable (order and combination of games still vary).

---

### User Story 2 - Host maintains the balanced list (Priority: P2)

As the host, I want to toggle a **Balanced** checkbox on any game in the **Annual games** admin table, so I can adapt to future nominees directly in the UI without code changes or redeploys.

**Why this priority**: Explicitly requested, but depends on the balancing behavior existing.

**Independent Test**: Toggle the **Balanced** checkbox on a seventh game in the Annual games table, start a session, and verify that game is balanced alongside the original six.

**Acceptance Scenarios**:

1. **Given** a seventh game is checked as **Balanced** in the Annual games table, **When** a session starts and packs are opened, **Then** it is distributed evenly with the others.
2. **Given** a game is unchecked in the Annual games table, **When** a session starts and packs are opened, **Then** it is treated like any other game in the normal random draw.
3. **Given** no games are checked as **Balanced**, **When** packs are opened, **Then** balancing is disabled and behavior is identical to the existing fully random draw (with no fallback to a hardcoded list).

---

### Edge Cases

- An ineligible game is checked as **Balanced** in the Annual games table: only eligible games enter a session when it starts, so ineligible games are ignored without error.
- More balanced games remain than packs left in the round (most likely in rounds 2 and 3): an extra pack is created for each leftover listed game so every game is drawn before the round can end.
- Extra pack with no go vote on its listed game: the GOTY call is void (not applied to any game).
- Extra pack where players hold GOTY calls: the call is applied automatically to the listed game only if at least one player put a go vote on it.
- Two GOTY-worthy games sharing a pack is only possible among non-balanced games; the existing GOTY-call cancellation rule applies unchanged there.
- A balanced game is already claimed/removed from the pool: it is no longer drawn and the remaining balanced games stay even among themselves.
- The same game is listed twice in the configuration: it is counted once.
- Pool is smaller than the pack size: the pack contains whatever is available, with no duplicates.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: System MUST support a configurable **Balanced** flag per game in the Annual games list to control which games are distributed evenly across opened packs.
- **FR-002**: Existing annual games matching the six default nominees (007 First Light, Control Resonant, Grand Theft Auto VI, Phantom Blade Zero, Resident Evil Requiem, and The Legend of Zelda Ocarina of Time) MUST be pre-flagged as **Balanced** by default.
- **FR-003**: A pack MUST contain at most one game from the balanced list.
- **FR-003a**: Which pack each balanced game lands in MUST be random and equally likely for each game, with each pack holding a balanced game when enough remain.
- **FR-003b**: When the packs left in a round cannot each hold a leftover listed game, the system MUST create extra packs, one per leftover listed game, so that every game in the round is drawn.
- **FR-003d**: If several players hold GOTY calls in an extra pack, all of them MUST apply to the listed game once at least one player has put a go vote on it.
- **FR-003c**: In an extra pack, a GOTY call MUST apply automatically to the pack's listed game only if at least one player put a go vote on it; otherwise the GOTY call MUST be void.
- **FR-004**: Packs MUST never contain duplicate games, and MUST retain the existing pack size.
- **FR-005**: Games not on the list MUST continue to be drawn randomly from the remaining eligible pool.
- **FR-006**: Pack contents and ordering MUST remain unpredictable to players.
- **FR-007**: The host MUST be able to add or remove games from the balanced list via a **Balanced** checkbox toggle in the **Annual games** admin table (and Add/Edit forms), with no code change.
- **FR-008**: A session MUST snapshot each eligible game's **Balanced** flag when the session starts, so live sessions stay consistent even if the admin table is edited later.
- **FR-009**: When no games in a session are flagged as **Balanced**, balancing MUST be disabled (normal random draw) with no fallback to any hardcoded title list.
- **FR-010**: Ineligible games in the Annual games table MUST NOT enter a session's pack draw even if their **Balanced** flag is checked.

### Key Entities

- **Balanced Game List**: Configurable set of game names to be evenly distributed; defaults to the six nominees.
- **Pack**: A set of unique games revealed to a player when opened.
- **Eligible Game Pool**: Games currently available to be drawn in a session.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Across 1,000 simulated rounds with the default list, 0 packs contain two or more balanced games, and each balanced game's pack position is uniformly distributed (each game's appearance in any given pack position within 5% of the mean).
- **SC-005**: In 100% of simulated rounds, every game is drawn before the round ends, even when listed games outnumber the packs left.
- **SC-002**: 100% of opened packs contain no duplicate games and have the expected number of games.
- **SC-003**: A host can toggle a game's **Balanced** checkbox in the Annual games table and see it take effect in the next session in under 30 seconds, with no code change or redeploy.
- **SC-004**: With an empty list, pack distribution is statistically indistinguishable from the current random behavior.

## Assumptions

- "Distribute evenly" means balanced games are separated so no two share a pack, with random position per game.
- Non-listed games continue to fill remaining slots at random as today.
- Configuration is maintained by admins via the **Balanced** checkbox on the **Annual games** admin table, not by players.
- Balanced flags are snapshotted per game when a session starts (`ready` to `live`).
- An extra pack contains its listed game and, if undrawn non-listed games remain, fills toward the round's pack size from them; otherwise it holds only the listed game.
- Normal GOTY-call cancellation rules still apply in regular packs; the extra-pack rule is the only exception.
- Applies to the existing Go Force TCG pack feature (spec 017).
