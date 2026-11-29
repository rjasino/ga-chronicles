import { describe, expect, it } from "vitest";
import { parseAnnualGameImport } from "@/features/go-force/annual-game-import";

describe("parseAnnualGameImport 11-field format", () => {
  it("parses valid 11-field records and normalizes trimmed values and blank optional URLs", () => {
    const result = parseAnnualGameImport(
      JSON.stringify([
        {
          title: "  Grand Theft Auto VI  ",
          gotyYear: 2026,
          genre: "  Shooter, Racing, Adventure  ",
          platforms: [" Xbox Series X|S ", "PlayStation 5"],
          release_date: " 2026-11-19 ",
          developer: " Rockstar Games, Rockstar North ",
          publisher: " Rockstar Games, Take-Two Interactive ",
          eligibilityState: "eligible",
          displayOrder: 1,
          cover_art: "https://images.igdb.com/igdb/image/upload/t_cover_big/cocv1v.jpg",
          youtube_video_trailer: "https://www.youtube.com/watch?v=QdBZY2fkU-0",
        },
        {
          title: "Display Order Zero Game",
          gotyYear: 2026,
          genre: "Indie",
          platforms: ["PC"],
          release_date: "2024-02-29",
          developer: "Indie Studio",
          publisher: "Indie Publisher",
          eligibilityState: "ineligible",
          displayOrder: 0,
          cover_art: "   ",
          youtube_video_trailer: "",
        },
      ]),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.gotyYear).toBe(2026);
    expect(result.invalidRecords).toEqual([]);
    expect(result.duplicateRecords).toEqual([]);
    expect(result.addCount).toBe(2);
    expect(result.skipCount).toBe(0);
    expect(result.records).toEqual([
      {
        title: "Grand Theft Auto VI",
        gotyYear: 2026,
        genre: "Shooter, Racing, Adventure",
        platforms: ["Xbox Series X|S", "PlayStation 5"],
        release_date: "2026-11-19",
        developer: "Rockstar Games, Rockstar North",
        publisher: "Rockstar Games, Take-Two Interactive",
        eligibilityState: "eligible",
        displayOrder: 1,
        cover_art: "https://images.igdb.com/igdb/image/upload/t_cover_big/cocv1v.jpg",
        youtube_video_trailer: "https://www.youtube.com/watch?v=QdBZY2fkU-0",
      },
      {
        title: "Display Order Zero Game",
        gotyYear: 2026,
        genre: "Indie",
        platforms: ["PC"],
        release_date: "2024-02-29",
        developer: "Indie Studio",
        publisher: "Indie Publisher",
        eligibilityState: "ineligible",
        displayOrder: 0,
        cover_art: null,
        youtube_video_trailer: null,
      },
    ]);
  });

  it("accepts youtu.be short links and mobile/music YouTube subdomains", () => {
    const result = parseAnnualGameImport(
      JSON.stringify([
        {
          title: "Short Link Game",
          gotyYear: 2026,
          genre: "Action",
          platforms: ["PC"],
          release_date: "2026-05-01",
          developer: "Dev",
          publisher: "Pub",
          eligibilityState: "eligible",
          displayOrder: 10000,
          cover_art: "",
          youtube_video_trailer: "https://youtu.be/QdBZY2fkU-0",
        },
        {
          title: "Mobile Link Game",
          gotyYear: 2026,
          genre: "Action",
          platforms: ["Switch 2"],
          release_date: "2026-06-15",
          developer: "Dev",
          publisher: "Pub",
          eligibilityState: "eligible",
          displayOrder: 2,
          cover_art: "",
          youtube_video_trailer: "https://m.youtube.com/watch?v=QdBZY2fkU-0",
        },
      ]),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.invalidRecords).toEqual([]);
    expect(result.addCount).toBe(2);
  });
});
