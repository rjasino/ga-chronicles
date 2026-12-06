import { randomInt } from "node:crypto";
import {
  BALANCED_GAME_TITLES,
  resolveBalancedGameIds,
  type BalancedGameCandidate,
} from "@/features/go-force/balanced-games.config";

/**
 * Shuffles an array using a cryptographically secure Fisher-Yates algorithm
 * backed by `node:crypto` `randomInt` (free of modulo bias).
 */
export function shuffleWithRandomInt<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const temp = result[i] as T;
    result[i] = result[j] as T;
    result[j] = temp;
  }
  return result;
}

/**
 * Draws up to `packSize` unique game IDs from `pool` using CSPRNG Fisher-Yates shuffling.
 * Preserves duplicate-free guarantees even if `pool` contains repeated entries.
 */
export function drawPackIds<T extends string>(pool: readonly T[], packSize: number): T[] {
  if (!Number.isInteger(packSize) || packSize < 1) {
    throw new Error(`Pack size must be a positive integer, received: ${packSize}`);
  }

  const uniquePool = Array.from(new Set(pool));
  if (uniquePool.length === 0) {
    return [];
  }

  const shuffled = shuffleWithRandomInt(uniquePool);
  return shuffled.slice(0, Math.min(packSize, shuffled.length));
}

export type BalancedPackDrawResult = {
  cardIds: string[];
  isExtraPack: boolean;
};

/**
 * Draws a pack of unique game IDs ensuring at most one game from `balancedTitles`
 * appears in the pack, with uniform random pack placement across remaining packs.
 * When only listed games remain, returns a single-card extra pack (`isExtraPack: true`).
 */
export function drawBalancedPack(
  pool: readonly BalancedGameCandidate[],
  packSize: number,
  balancedTitles: readonly string[] = BALANCED_GAME_TITLES,
): BalancedPackDrawResult {
  if (!Number.isInteger(packSize) || packSize < 1) {
    throw new Error(`Pack size must be a positive integer, received: ${packSize}`);
  }

  const seenIds = new Set<string>();
  const uniquePool: BalancedGameCandidate[] = [];
  for (const item of pool) {
    if (seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    uniquePool.push(item);
  }

  if (uniquePool.length === 0) {
    return { cardIds: [], isExtraPack: false };
  }

  const hasExplicitFlags = uniquePool.some((item) => typeof item.isBalanced === "boolean");
  const balancedIds = hasExplicitFlags
    ? new Set(uniquePool.filter((item) => item.isBalanced === true).map((item) => item.id))
    : resolveBalancedGameIds(uniquePool, balancedTitles).balancedIds;
  if (balancedIds.size === 0) {
    return {
      cardIds: drawPackIds(
        uniquePool.map((item) => item.id),
        packSize,
      ),
      isExtraPack: false,
    };
  }

  const listed = uniquePool.filter((item) => balancedIds.has(item.id));
  const unlisted = uniquePool.filter((item) => !balancedIds.has(item.id));

  if (unlisted.length === 0) {
    const chosen = listed[randomInt(0, listed.length)] as BalancedGameCandidate;
    return { cardIds: [chosen.id], isExtraPack: true };
  }

  const packsRemaining = Math.ceil(uniquePool.length / packSize);
  const includeListed =
    listed.length >= packsRemaining || randomInt(0, packsRemaining) < listed.length;

  if (!includeListed) {
    const fill = shuffleWithRandomInt(unlisted)
      .slice(0, Math.min(packSize, unlisted.length))
      .map((item) => item.id);
    return { cardIds: fill, isExtraPack: false };
  }

  const chosenListed = listed[randomInt(0, listed.length)] as BalancedGameCandidate;
  const fillCount = Math.min(Math.max(packSize - 1, 0), unlisted.length);
  const fill = shuffleWithRandomInt(unlisted)
    .slice(0, fillCount)
    .map((item) => item.id);

  return {
    cardIds: shuffleWithRandomInt([chosenListed.id, ...fill]),
    isExtraPack: false,
  };
}
