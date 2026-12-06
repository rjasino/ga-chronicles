# Research: Balanced Pack Distribution

## Findings from the current code
- `openGoForcePack` (`game-actions.ts`) calls `drawBalancedPack` then RPC `go_force_open_pack`.
- `go_force_start_session` (`0019_go-force-tcg-packs.sql`) snapshots eligible `go_force_annual_games` rows into `go_force_session_games` when a session transitions from `ready` to `live`.
- `_go_force_close_pack_internal` (`0020_go-force-goty-call.sql`) completes a round when drawn cards >= pool size, resolves GOTY Calls, and advances games with any Go vote.

## Decision 1: At most one balanced game per pack, uniformly random pack position
- **Decision**: With `L` undrawn balanced games, `N` undrawn games and `P = ceil(N / packSize)` packs left, include one randomly chosen balanced game with probability `min(1, L / P)`; fill the remaining slots from non-balanced games with the CSPRNG shuffle; shuffle card order.
- **Rationale**: Sequential selection sampling picks a uniform random subset of pack positions and never runs out of packs; stateless; satisfies never-two-together and fair position.
- **Alternatives**: Pre-assigning games to pack slots at session start; weighted sampling.

## Decision 2: Extra packs are trailing single-balanced-game packs
- **Decision**: When no non-balanced games remain but balanced games do (`M = 0`, `L > 0`), draw one balanced game as an extra pack and flag it `is_extra_pack`.
- **Rationale**: Guarantees every game is drawn (FR-003b) and the round completes via the existing close logic.
- **Alternatives**: Relaxing never-together; dropping leftovers.

## Decision 3: Allow short packs in the RPC, flag extra packs
- **Decision**: Migration `0022` changes `go_force_open_pack` to accept `1..least(pack_size, remaining)` distinct valid cards and `is_extra_pack` (extra requires exactly one card).
- **Rationale**: Existing exact-count validation would reject single-card extra packs and short final packs.
- **Alternatives**: Padding with already-drawn games.

## Decision 4: Extra-pack GOTY resolution at close
- **Decision**: In `_go_force_close_pack_internal`, if `is_extra_pack` is true: if any Go vote exists on its card, every Active participant with an unused Call gets a succeeded call row, a spent token, and an endorsement on that game; otherwise outcome is `void` and tokens are kept.
- **Rationale**: Matches FR-003c/FR-003d atomically inside the close transaction.
- **Alternatives**: Resolving app-side after close.

## Decision 5: Configuration via Annual games admin table checkbox (no hardcoded fallback)
- **Decision**: Store `balanced_pack boolean not null default false` on `go_force_annual_games` (pre-seeded `true` for the six default nominees), snapshot it onto `go_force_session_games.balanced_pack_snapshot` in `go_force_start_session`, and expose an instant checkbox toggle on each row of the **Annual games** admin table (`setAnnualGameBalanced`). In `openGoForcePack`, pass `isBalanced: Boolean(game.balanced_pack_snapshot)` with `[]` for `balancedTitles` so there is no fallback to `BALANCED_GAME_TITLES`.
- **Rationale**: Admins can manage the list directly in the UI without code edits or redeploys, sessions stay isolated from mid-session edits, and unchecking all games cleanly disables balancing.
- **Alternatives**: Code-only config file with hardcoded fallback (rejected by user).

## Decision 6: Manual Call picker in extra packs
- **Decision**: Hide the player's GOTY Call control in extra packs and show an automatic-Call note; `go_force_submit_pack_selection` ignores any Call for an extra pack.
- **Rationale**: Calls are automatic there, so a manual choice would be misleading.
