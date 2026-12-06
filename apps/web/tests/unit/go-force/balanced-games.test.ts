import { describe, expect, it } from "vitest";
import {
  BALANCED_GAME_TITLES,
  normalizeGameTitle,
  resolveBalancedGameIds,
} from "@/features/go-force/balanced-games.config";
import { drawBalancedPack } from "@/features/go-force/pack-shuffle";

describe("Balanced games configuration & matching", () => {
  it("exports the six default GOTY nominees", () => {
    expect(BALANCED_GAME_TITLES).toEqual([
      "007 First Light",
      "Control Resonant",
      "Grand Theft Auto VI",
      "Phantom Blade Zero",
      "Resident Evil Requiem",
      "The Legend of Zelda Ocarina of Time",
    ]);
  });

  it("matches titles case-insensitively with trimmed and collapsed whitespace", () => {
    const pool = [
      { id: "g1", title: "  007   first   light " },
      { id: "g2", title: "GRAND THEFT AUTO VI" },
      { id: "g3", title: "Unlisted Indie" },
    ];

    expect(normalizeGameTitle("  Control   Resonant ")).toBe("control resonant");

    const { balancedIds, unmatchedTitles } = resolveBalancedGameIds(pool, [
      "007 First Light",
      "grand theft auto vi",
      "  Control   Resonant  ",
    ]);

    expect(balancedIds).toEqual(new Set(["g1", "g2"]));
    expect(unmatchedTitles).toEqual(["Control   Resonant"]);
  });

  it("deduplicates repeated entries in the config list", () => {
    const pool = [
      { id: "g1", title: "Phantom Blade Zero" },
      { id: "g2", title: "Other" },
    ];

    const { balancedIds, unmatchedTitles } = resolveBalancedGameIds(pool, [
      "Phantom Blade Zero",
      "  phantom   blade zero ",
      "Missing Title",
      "missing title",
    ]);

    expect(balancedIds).toEqual(new Set(["g1"]));
    expect(unmatchedTitles).toEqual(["Missing Title"]);
  });

  it("disables balancing when list is empty and supports adding/removing titles", () => {
    const pool = [
      ...BALANCED_GAME_TITLES.map((title, i) => ({ id: `l-${i}`, title })),
      { id: "extra-nominee", title: "Seventh Contender" },
      ...Array.from({ length: 13 }, (_, i) => ({ id: `o-${i}`, title: `Other ${i}` })),
    ];

    const empty = resolveBalancedGameIds(pool, []);
    expect(empty.balancedIds.size).toBe(0);

    const expandedTitles = [...BALANCED_GAME_TITLES, "Seventh Contender"];
    const expandedIds = resolveBalancedGameIds(pool, expandedTitles).balancedIds;
    expect(expandedIds.has("extra-nominee")).toBe(true);

    let remaining = [...pool];
    while (remaining.length > 0) {
      const { cardIds } = drawBalancedPack(remaining, 5, expandedTitles);
      const listedInPack = cardIds.filter((id) => expandedIds.has(id));
      expect(listedInPack.length).toBeLessThanOrEqual(1);
      const drawnSet = new Set(cardIds);
      remaining = remaining.filter((g) => !drawnSet.has(g.id));
    }
  });
});
