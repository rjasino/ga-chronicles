import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getVerifiedSession: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/supabase/session", () => ({ getVerifiedSession: mocks.getVerifiedSession }));

import { importAnnualGames } from "@/features/go-force/admin-actions";

function validRecord(overrides: Record<string, unknown> = {}) {
  return {
    title: "Valid Game",
    gotyYear: 2026,
    genre: "Action",
    platforms: ["PC"],
    release_date: "2026-10-01",
    developer: "Dev",
    publisher: "Pub",
    eligibilityState: "eligible",
    displayOrder: 1,
    cover_art: "https://example.com/cover.jpg",
    youtube_video_trailer: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    ...overrides,
  };
}

function formFor(raw: unknown) {
  const formData = new FormData();
  formData.set("json", typeof raw === "string" ? raw : JSON.stringify(raw));
  return formData;
}

describe("importAnnualGames server validation and atomicity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getVerifiedSession.mockResolvedValue({
      userId: "admin-id",
      username: "admin",
      roles: ["admin"],
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("rejects unauthorized callers before touching the database", async () => {
    mocks.getVerifiedSession.mockResolvedValue({
      userId: "reader-id",
      username: "reader",
      roles: ["reader"],
    });

    await expect(importAnnualGames({}, formFor([validRecord()]))).resolves.toEqual({
      error: "Only an admin can import the annual game list.",
    });
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON and invalid field records without inserting", async () => {
    await expect(importAnnualGames({}, formFor("{bad json"))).resolves.toEqual({
      error: "The selected file is not valid JSON.",
    });

    await expect(
      importAnnualGames({}, formFor([validRecord({ release_date: "2026-02-30" })])),
    ).resolves.toEqual({
      error: "Fix the invalid records in the file before importing.",
    });

    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("reports a non-partial failure when the batch insert fails", async () => {
    const existingQuery = {
      eq: vi.fn(async () => ({ data: [], error: null })),
    };
    const select = vi.fn(() => existingQuery);
    const insert = vi.fn(() => ({
      select: vi.fn(async () => ({
        data: null,
        error: { code: "22000", message: "Batch failure" },
      })),
    }));
    mocks.createClient.mockResolvedValue({
      from: vi.fn(() => ({ select, insert })),
    });

    await expect(
      importAnnualGames({}, formFor([validRecord({ title: "One" }), validRecord({ title: "Two" })])),
    ).resolves.toMatchObject({
      error:
        "The games could not be saved. Nothing from the batch was saved. Refresh and review the file again.",
      errorId: expect.any(String),
    });

    expect(insert).toHaveBeenCalledTimes(1);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
