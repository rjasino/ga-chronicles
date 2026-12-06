# Data Model: Balanced Pack Distribution

## go_force_annual_games (extended)
- `balanced_pack boolean not null default false`: whether this game must be separated (at most one per pack) when included in a session. Pre-seeded `true` for existing rows matching the six default nominees.

## go_force_session_games (extended)
- `balanced_pack_snapshot boolean not null default false`: snapshot of `go_force_annual_games.balanced_pack` captured when the session starts (`go_force_start_session`).

## go_force_packs (extended)
- `is_extra_pack boolean not null default false`: true for a trailing pack holding one leftover balanced game.
- Rule: an extra pack has exactly one card.

## DrawInput / DrawResult (runtime)
- Input: remaining games `{ id, title, isBalanced }`, `packSize`, optional fallback `balancedTitles` (passed as `[]` by `openGoForcePack`).
- Result: `{ cardIds: string[], isExtraPack: boolean }`, unique IDs, `1..min(packSize, remaining)` cards, at most one balanced game, random order.

## Draw rules
- `L` balanced and `M` non-balanced remaining, `N = L + M`, `P = ceil(N / packSize)`.
- `L = 0`: normal draw (balancing disabled). `M = 0, L > 0`: extra pack with one random balanced game.
- Otherwise include one random balanced game with probability `min(1, L / P)`; fill from non-balanced.

## Extra-pack GOTY resolution (at close)
- Condition: at least one Go vote on the pack's card.
- Met: each Active participant with an unused Call gets a succeeded call, token spent, one endorsement on the game.
- Not met: no calls applied; outcome `void`; tokens kept.
