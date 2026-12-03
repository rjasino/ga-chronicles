import { describe, expect, it } from "vitest";
import { drawPackIds, shuffleWithRandomInt } from "@/features/go-force/pack-shuffle";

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
