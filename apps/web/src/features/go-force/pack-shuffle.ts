import { randomInt } from "node:crypto";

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
