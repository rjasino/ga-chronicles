# Contract: Balanced Draw, Admin Toggle, and Extra Packs

## Admin UI & Action
- Table column **Balanced** in `GoForceAdminControls` (`apps/web/src/components/go-force/admin-controls.tsx`) renders a checkbox per annual game calling `setAnnualGameBalanced(gameId, balancedPack)`.
- Add/Edit annual game forms include `balancedPack` (`balanced_pack` column).
- `go_force_start_session(target_session)` copies `go_force_annual_games.balanced_pack` into `go_force_session_games.balanced_pack_snapshot` for eligible games.

## Draw function (pure)
`drawBalancedPack(pool: readonly BalancedGameCandidate[], packSize: number, balancedTitles?: readonly string[]): { cardIds: string[]; isExtraPack: boolean }`

Guarantees:
1. Unique IDs; `1..min(packSize, pool.length)` cards; empty pool returns no cards.
2. When `isBalanced` booleans are present on candidates (as passed by `openGoForcePack`), they are authoritative with no fallback to `balancedTitles`.
3. At most one balanced game per pack.
4. When zero games are balanced, behaves identically to `drawPackIds`.
5. `isExtraPack` is true only when only balanced games remain (single-card pack).
6. Invalid `packSize` throws `"Pack size must be a positive integer..."`.

## RPC: `go_force_open_pack(target_session uuid, shuffled_card_game_ids uuid[], is_extra_pack boolean default false)`
- Accepts `1..least(pack_size, remaining)` distinct cards from the remaining pool.
- `is_extra_pack = true` requires exactly one card.
- Persists `go_force_packs.is_extra_pack`; response adds `isExtraPack`.

## RPC: pack close (`_go_force_close_pack_internal`)
- Normal packs: unchanged (one Call succeeds, two or more clash).
- Extra packs: if any Go vote on the card, all Active holders' Calls succeed on that game; else `gotyCallOutcome = 'void'`.

## UI
- Extra pack is labelled; manual Call control hidden; reveal shows applied or void outcome.
