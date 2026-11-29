import { expect, test } from "@playwright/test";

function gamesJsonFile(records: unknown[], name = "metadata-import.json") {
  return {
    name,
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(records)),
  };
}

async function signInAdmin(page: import("@playwright/test").Page) {
  await page.goto("/sign-in");
  await page.getByLabel("Username").fill("localadmin");
  await page.getByLabel("Password").fill("local-admin-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("admins review and confirm a valid 11-field metadata JSON import", async ({ page }) => {
  test.setTimeout(120_000);
  await signInAdmin(page);
  await page.goto("/admin/go-force");
  await page.getByRole("tab", { name: "Annual games" }).click();

  const runId = Date.now();
  const year = 2070 + (runId % 20);
  const title = `Full Metadata Game ${runId}`;

  await page.getByLabel("Games JSON file").setInputFiles(
    gamesJsonFile([
      {
        title,
        gotyYear: year,
        genre: "Shooter, Racing, Adventure",
        platforms: ["Xbox Series X|S", "PlayStation 5"],
        release_date: `${year}-11-19`,
        developer: "Rockstar Games, Rockstar North",
        publisher: "Rockstar Games, Take-Two Interactive",
        eligibilityState: "eligible",
        displayOrder: 0,
        cover_art: "https://images.igdb.com/igdb/image/upload/t_cover_big/cocv1v.jpg",
        youtube_video_trailer: "https://www.youtube.com/watch?v=QdBZY2fkU-0",
      },
    ]),
  );

  await expect(page.getByRole("heading", { name: "Review import" })).toBeVisible();
  await expect(page.getByText(`GOTY ${year} \u00b7 1 to add \u00b7 0 to skip`)).toBeVisible();
  const reviewTable = page.getByRole("table", { name: "Parsed annual game records" });
  await expect(reviewTable).toContainText(title);
  await expect(reviewTable).toContainText("Xbox Series X|S, PlayStation 5");
  await expect(reviewTable).toContainText(`${year}-11-19`);
  await expect(reviewTable).toContainText("https://www.youtube.com/watch?v=QdBZY2fkU-0");

  await page.getByRole("button", { name: "Confirm import" }).click();
  await expect(page.getByText("Added 1 game. Skipped 0 duplicate games.")).toBeVisible();

  const annualTable = page.getByRole("table", {
    name: "Annual games, including eligible and ineligible titles",
  });
  await expect(annualTable).toContainText(title);
});
