import { describe, expect, it } from "vitest";
import {
  ANNUAL_GAME_IMPORT_MAX_BYTES,
  ANNUAL_GAME_IMPORT_MAX_RECORDS,
  parseAnnualGameImport,
} from "@/features/go-force/annual-game-import";

function validRecord(overrides: Record<string, unknown> = {}) {
  return {
    title: "Sample Game",
    gotyYear: 2026,
    genre: "Action",
    platforms: ["PC", "PlayStation 5"],
    release_date: "2026-09-15",
    developer: "Sample Dev",
    publisher: "Sample Pub",
    eligibilityState: "eligible",
    displayOrder: 1,
    cover_art: "https://example.com/cover.jpg",
    youtube_video_trailer: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    ...overrides,
  };
}

describe("parseAnnualGameImport 11-field validation", () => {
  it("reports missing required keys by record position and field name", () => {
    const result = parseAnnualGameImport(
      JSON.stringify([
        {
          title: "Incomplete",
          gotyYear: 2026,
        },
      ]),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.records).toEqual([]);
    expect(result.invalidRecords).toHaveLength(1);
    const messages = result.invalidRecords[0]?.messages.join(" ") ?? "";
    expect(messages).toContain("genre");
    expect(messages).toContain("platforms");
    expect(messages).toContain("release_date");
    expect(messages).toContain("developer");
    expect(messages).toContain("publisher");
    expect(messages).toContain("eligibilityState");
    expect(messages).toContain("displayOrder");
    expect(messages).toContain("cover_art");
    expect(messages).toContain("youtube_video_trailer");
  });

  it("rejects invalid calendar dates and non-YYYY-MM-DD formats", () => {
    const result = parseAnnualGameImport(
      JSON.stringify([
        validRecord({ release_date: "2026-02-30" }),
        validRecord({ title: "Non Leap", release_date: "2025-02-29" }),
        validRecord({ title: "Slash Date", release_date: "2026/11/19" }),
      ]),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.invalidRecords).toHaveLength(3);
    result.invalidRecords.forEach((issue) => {
      expect(issue.messages.join(" ")).toContain("release_date");
    });
  });

  it("rejects non-array, empty, blank-item, and duplicate-item platforms", () => {
    const result = parseAnnualGameImport(
      JSON.stringify([
        validRecord({ platforms: "PC" }),
        validRecord({ title: "Empty", platforms: [] }),
        validRecord({ title: "Blank Item", platforms: ["PC", "  "] }),
        validRecord({ title: "Duplicate Item", platforms: ["PC", "pc"] }),
      ]),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.invalidRecords).toHaveLength(4);
    result.invalidRecords.forEach((issue) => {
      expect(issue.messages.join(" ")).toContain("platforms");
    });
  });

  it("rejects malformed cover_art and non-YouTube youtube_video_trailer URLs", () => {
    const result = parseAnnualGameImport(
      JSON.stringify([
        validRecord({ cover_art: "ftp://example.com/cover.jpg" }),
        validRecord({ title: "Bad Cover", cover_art: "not-a-url" }),
        validRecord({ title: "Vimeo Trailer", youtube_video_trailer: "https://vimeo.com/123456" }),
        validRecord({
          title: "Lookalike Host",
          youtube_video_trailer: "https://notyoutube.com/watch?v=123",
        }),
        validRecord({
          title: "Non HTTP Trailer",
          youtube_video_trailer: "javascript:alert(1)",
        }),
      ]),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.invalidRecords).toHaveLength(5);
    expect(result.invalidRecords[0]?.messages.join(" ")).toContain("cover_art");
    expect(result.invalidRecords[1]?.messages.join(" ")).toContain("cover_art");
    expect(result.invalidRecords[2]?.messages.join(" ")).toContain("youtube_video_trailer");
    expect(result.invalidRecords[3]?.messages.join(" ")).toContain("youtube_video_trailer");
    expect(result.invalidRecords[4]?.messages.join(" ")).toContain("youtube_video_trailer");
  });

  it("validates eligibilityState and displayOrder zero/negative/above-range boundaries", () => {
    const result = parseAnnualGameImport(
      JSON.stringify([
        validRecord({ title: "Zero Order", displayOrder: 0 }),
        validRecord({ title: "Max Order", displayOrder: 10000 }),
        validRecord({ title: "Negative Order", displayOrder: -1 }),
        validRecord({ title: "Over Range", displayOrder: 10001 }),
        validRecord({ title: "Bad Eligibility", eligibilityState: "nominated" }),
      ]),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.addCount).toBe(2);
    expect(result.invalidRecords).toHaveLength(3);
    expect(result.invalidRecords[0]).toMatchObject({ position: 3 });
    expect(result.invalidRecords[0]?.messages.join(" ")).toContain("displayOrder");
    expect(result.invalidRecords[1]).toMatchObject({ position: 4 });
    expect(result.invalidRecords[1]?.messages.join(" ")).toContain("displayOrder");
    expect(result.invalidRecords[2]).toMatchObject({ position: 5 });
    expect(result.invalidRecords[2]?.messages.join(" ")).toContain("eligibilityState");
  });

  it("enforces file size, record count, single-year, and case-insensitive duplicate rules", () => {
    const oversized = parseAnnualGameImport(JSON.stringify([validRecord()]), {
      byteLength: ANNUAL_GAME_IMPORT_MAX_BYTES + 1,
    });
    expect(oversized).toEqual({
      ok: false,
      error: "Choose a JSON file that is 512 KiB or smaller.",
    });

    const tooMany = parseAnnualGameImport(
      JSON.stringify(
        Array.from({ length: ANNUAL_GAME_IMPORT_MAX_RECORDS + 1 }, (_, i) =>
          validRecord({ title: `Game ${i + 1}`, displayOrder: i }),
        ),
      ),
    );
    expect(tooMany).toEqual({
      ok: false,
      error: `Import at most ${ANNUAL_GAME_IMPORT_MAX_RECORDS} games at a time.`,
    });

    const mixedYears = parseAnnualGameImport(
      JSON.stringify([validRecord({ gotyYear: 2025 }), validRecord({ gotyYear: 2026 })]),
    );
    expect(mixedYears).toEqual({
      ok: false,
      error: "All records in the file must use the same GOTY year.",
    });

    const duplicates = parseAnnualGameImport(
      JSON.stringify([
        validRecord({ title: " existing GAME " }),
        validRecord({ title: "Fresh Game" }),
        validRecord({ title: "fresh game" }),
      ]),
      { existingGames: [{ goty_year: 2026, title: "Existing Game" }] },
    );
    expect(duplicates.ok).toBe(true);
    if (!duplicates.ok) return;
    expect(duplicates.addCount).toBe(1);
    expect(duplicates.skipCount).toBe(2);
    expect(duplicates.duplicateRecords).toEqual([
      { position: 1, title: "existing GAME", reason: "existing" },
      { position: 3, title: "fresh game", reason: "file" },
    ]);
  });
});
