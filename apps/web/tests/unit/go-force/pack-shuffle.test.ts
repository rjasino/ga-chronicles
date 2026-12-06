import { describe, expect, it } from "vitest";
import { BALANCED_GAME_TITLES } from "@/features/go-force/balanced-games.config";
import {
  drawBalancedPack,
  drawPackIds,
  shuffleWithRandomInt,
} from "@/features/go-force/pack-shuffle";

function makePool(total: number, listedTitles: readonly string[] = BALANCED_GAME_TITLES) {
  const listed = listedTitles.map((title, idx) => ({
    id: `listed-${idx + 1}`,
    title,
  }));
  const unlistedCount = Math.max(0, total - listed.length);
  const unlisted = Array.from({ length: unlistedCount }, (_, idx) => ({
    id: `other-${idx + 1}`,
    title: `Other Game ${idx + 1}`,
  }));
  return [...listed, ...unlisted];
}

function drawFullRound(
  pool: readonly { id: string; title: string }[],
  packSize: number,
  titles: readonly string[],
) {
  let remaining = [...pool];
  const packs: { cardIds: string[]; isExtraPack: boolean }[] = [];
  while (remaining.length > 0) {
    const pack = drawBalancedPack(remaining, packSize, titles);
    packs.push(pack);
    const drawnSet = new Set(pack.cardIds);
    remaining = remaining.filter((item) => !drawnSet.has(item.id));
  }
  return packs;
}

describe("Go Force CSPRNG pack shuffler", () => {
  it("shuffles without losing or duplicating elements", () => {
    const input = ["g1", "g2", "g3", "g4", "g5", "g6", "g7", "g8", "g9", "g10"];
    const shuffled = shuffleWithRandomInt(input);

    expect(shuffled).toHaveLength(input.length);
    expect([...shuffled].sort()).toEqual([...input].sort());
    expect(input).toEqual(["g1", "g2", "g3", "g4", "g5", "g6", "g7", "g8", "g9", "g10"]);
  });

  it("draws up to packSize unique game IDs and handles remainder packs", () => {
    const pool = Array.from({ length: 14 }, (_, idx) => `game-${idx + 1}`);
    const firstPack = drawPackIds(pool, 10);
    expect(firstPack).toHaveLength(10);
    expect(new Set(firstPack).size).toBe(10);
    for (const id of firstPack) {
      expect(pool).toContain(id);
    }

    const remaining = pool.filter((id) => !firstPack.includes(id));
    const remainderPack = drawPackIds(remaining, 10);
    expect(remainderPack).toHaveLength(4);
    expect(new Set(remainderPack).size).toBe(4);
  });

  it("deduplicates pool inputs and returns empty array for empty pools", () => {
    expect(drawPackIds([], 10)).toEqual([]);
    const drawn = drawPackIds(["a", "a", "b", "b", "c"], 5);
    expect(drawn).toHaveLength(3);
    expect(new Set(drawn)).toEqual(new Set(["a", "b", "c"]));
  });

  it("rejects non-positive or non-integer pack sizes", () => {
    expect(() => drawPackIds(["a", "b"], 0)).toThrow(/Pack size must be a positive integer/);
    expect(() => drawPackIds(["a", "b"], -3)).toThrow(/Pack size must be a positive integer/);
    expect(() => drawPackIds(["a", "b"], 2.5)).toThrow(/Pack size must be a positive integer/);
  });
});

describe("Balanced pack distribution", () => {
  it("returns empty pack for empty pool and rejects invalid packSize", () => {
    expect(drawBalancedPack([], 10)).toEqual({ cardIds: [], isExtraPack: false });
    expect(() => drawBalancedPack([{ id: "1", title: "Game" }], 0)).toThrow(
      /Pack size must be a positive integer/,
    );
  });

  it("places at most one listed game per pack, keeps unique IDs, and matches packSize", () => {
    const pool = makePool(60);
    const listedIds = new Set(pool.slice(0, BALANCED_GAME_TITLES.length).map((g) => g.id));
    const packs = drawFullRound(pool, 10, BALANCED_GAME_TITLES);

    expect(packs).toHaveLength(6);
    const allDrawn = new Set<string>();
    for (const pack of packs) {
      expect(pack.isExtraPack).toBe(false);
      expect(pack.cardIds).toHaveLength(10);
      expect(new Set(pack.cardIds).size).toBe(10);
      const listedInPack = pack.cardIds.filter((id) => listedIds.has(id));
      expect(listedInPack.length).toBeLessThanOrEqual(1);
      for (const id of pack.cardIds) allDrawn.add(id);
    }
    expect(allDrawn.size).toBe(60);
  });

  it("falls back to normal random draw when balanced list is empty or unmatched", () => {
    const pool = makePool(20);
    const emptyResult = drawBalancedPack(pool, 10, []);
    expect(emptyResult.isExtraPack).toBe(false);
    expect(emptyResult.cardIds).toHaveLength(10);

    const unmatchedResult = drawBalancedPack(pool, 10, ["Nonexistent Game"]);
    expect(unmatchedResult.isExtraPack).toBe(false);
    expect(unmatchedResult.cardIds).toHaveLength(10);
  });

  it("uses explicit isBalanced flags when provided on pool items", () => {
    const pool = [
      { id: "a", title: "Alpha", isBalanced: true },
      { id: "b", title: "Beta", isBalanced: true },
      { id: "c", title: "Gamma", isBalanced: false },
      { id: "d", title: "Delta", isBalanced: false },
    ];
    const result = drawBalancedPack(pool, 2, BALANCED_GAME_TITLES);
    const balancedCount = result.cardIds.filter((id) => id === "a" || id === "b").length;
    expect(balancedCount).toBeLessThanOrEqual(1);
    expect(result.isExtraPack).toBe(false);

    const allUnchecked = pool.map((g) => ({ ...g, isBalanced: false }));
    const uncheckedResult = drawBalancedPack(allUnchecked, 4, BALANCED_GAME_TITLES);
    expect(uncheckedResult.cardIds).toHaveLength(4);
    expect(uncheckedResult.isExtraPack).toBe(false);
  });

  it("creates single-card extra packs only when only listed games remain", () => {
    const pool = makePool(10); // 6 listed + 4 unlisted
    const listedIds = new Set(pool.slice(0, 6).map((g) => g.id));
    const packs = drawFullRound(pool, 5, BALANCED_GAME_TITLES);

    const allDrawn = new Set<string>();
    const extraPacks = packs.filter((p) => p.isExtraPack);
    const regularPacks = packs.filter((p) => !p.isExtraPack);

    expect(regularPacks.length).toBeGreaterThanOrEqual(1);
    expect(extraPacks.length).toBeGreaterThanOrEqual(1);

    for (const pack of packs) {
      const listedInPack = pack.cardIds.filter((id) => listedIds.has(id));
      expect(listedInPack.length).toBeLessThanOrEqual(1);
      if (pack.isExtraPack) {
        expect(pack.cardIds).toHaveLength(1);
        expect(listedInPack).toHaveLength(1);
      }
      for (const id of pack.cardIds) allDrawn.add(id);
    }
    expect(allDrawn.size).toBe(pool.length);
  });

  it(
    "keeps 0 shared packs across 1,000 simulated Round 1 rounds and uniform pack positions within 5% of mean",
    () => {
      // 1,000 Round 1 rounds (85 games, 6 default nominees, packSize 10)
      const roundOnePool = makePool(85);
      const roundOneListedIds = new Set(roundOnePool.slice(0, 6).map((g) => g.id));
      for (let r = 0; r < 1000; r += 1) {
        const packs = drawFullRound(roundOnePool, 10, BALANCED_GAME_TITLES);
        expect(packs).toHaveLength(9);
        const seen = new Set<string>();
        for (const pack of packs) {
          expect(pack.isExtraPack).toBe(false);
          let listedInPack = 0;
          for (const id of pack.cardIds) {
            seen.add(id);
            if (roundOneListedIds.has(id)) listedInPack += 1;
          }
          expect(listedInPack).toBeLessThanOrEqual(1);
        }
        expect(seen.size).toBe(85);
      }

      // 20,000 rounds (30 games, 3 balanced titles, 3 packs of 10) for 5-sigma <= 5% uniformity check
      const uniformTitles = BALANCED_GAME_TITLES.slice(0, 3);
      const uniformPool = makePool(30, uniformTitles);
      const listedIds = uniformPool.slice(0, 3).map((g) => g.id);
      const listedIdSet = new Set(listedIds);
      const rounds = 20_000;
      const numPacks = 3;
      const positionCounts = new Map<string, number[]>(
        listedIds.map((id) => [id, Array.from({ length: numPacks }, () => 0)]),
      );

      for (let r = 0; r < rounds; r += 1) {
        const packs = drawFullRound(uniformPool, 10, uniformTitles);
        expect(packs).toHaveLength(numPacks);
        packs.forEach((pack, packIdx) => {
          for (const id of pack.cardIds) {
            if (listedIdSet.has(id)) {
              const counts = positionCounts.get(id)!;
              counts[packIdx] = (counts[packIdx] ?? 0) + 1;
            }
          }
        });
      }

      const expectedPerPosition = rounds / numPacks;
      for (const counts of positionCounts.values()) {
        for (const count of counts) {
          const relativeDiff = Math.abs(count - expectedPerPosition) / expectedPerPosition;
          expect(relativeDiff).toBeLessThanOrEqual(0.05);
        }
      }
    },
    20_000,
  );

  it("draws every game in small Round 2/3 rounds where listed games outnumber regular packs", () => {
    const pool = makePool(8); // 6 listed + 2 unlisted
    const listedIds = new Set(pool.slice(0, 6).map((g) => g.id));

    for (let i = 0; i < 50; i += 1) {
      const packs = drawFullRound(pool, 2, BALANCED_GAME_TITLES);
      const drawn = new Set<string>();
      for (const pack of packs) {
        expect(pack.cardIds.filter((id) => listedIds.has(id)).length).toBeLessThanOrEqual(1);
        for (const id of pack.cardIds) drawn.add(id);
      }
      expect(drawn.size).toBe(pool.length);
    }
  });
});
