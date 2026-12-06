/**
 * Titles of games that must never appear together in the same Go Force card pack.
 *
 * Production sessions use the Annual games Balanced flag, snapshotted when
 * the session starts. This list is a fallback for callers without explicit
 * snapshot flags; matching is case-insensitive and whitespace-tolerant.
 */
export const BALANCED_GAME_TITLES: readonly string[] = [
  "007 First Light",
  "Control Resonant",
  "Grand Theft Auto VI",
  "Phantom Blade Zero",
  "Resident Evil Requiem",
  "The Legend of Zelda Ocarina of Time",
];

/** Normalizes a game title for case-insensitive, whitespace-tolerant comparison. */
export function normalizeGameTitle(title: string): string {
  return (title ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

export type BalancedGameCandidate = {
  id: string;
  title: string;
  isBalanced?: boolean;
};

export type ResolvedBalancedGames = {
  balancedIds: Set<string>;
  unmatchedTitles: string[];
};

/**
 * Matches configured balanced game titles against `pool` using normalized
 * titles and deduplicated entries. Titles not found in `pool` are returned in
 * `unmatchedTitles` without throwing.
 */
export function resolveBalancedGameIds(
  pool: readonly BalancedGameCandidate[],
  titles: readonly string[] = BALANCED_GAME_TITLES,
): ResolvedBalancedGames {
  const idsByNormalizedTitle = new Map<string, string[]>();
  for (const item of pool) {
    const key = normalizeGameTitle(item.title);
    if (!key) continue;
    const existing = idsByNormalizedTitle.get(key);
    if (existing) {
      existing.push(item.id);
    } else {
      idsByNormalizedTitle.set(key, [item.id]);
    }
  }

  const balancedIds = new Set<string>();
  const unmatchedTitles: string[] = [];
  const seenNormalized = new Set<string>();

  for (const rawTitle of titles) {
    const normalized = normalizeGameTitle(rawTitle);
    if (!normalized || seenNormalized.has(normalized)) continue;
    seenNormalized.add(normalized);

    const matchedIds = idsByNormalizedTitle.get(normalized);
    if (matchedIds && matchedIds.length > 0) {
      for (const id of matchedIds) {
        balancedIds.add(id);
      }
    } else {
      unmatchedTitles.push(rawTitle.trim());
    }
  }

  return { balancedIds, unmatchedTitles };
}
