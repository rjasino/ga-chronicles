import { expect, test } from "@playwright/test";

function gamesJsonFile(records: unknown[], name = "validation-import.json") {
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

test("invalid 11-field metadata disables confirmation and cancellation leaves the list unchanged", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signInAdmin(page);
  await page.goto("/admin/go-force");
  await page.getByRole("tab", { name: "Annual games" }).click();

  const rowsBefore = await page.locator("tr[data-game-id]").count();
  const fileInput = page.getByLabel("Games JSON file");

  await fileInput.setInputFiles(
    gamesJsonFile([
      {
        title: "Bad Date & Trailer",
        gotyYear: 2030,
        genre: "Action",
        platforms: ["PC"],
        release_date: "2030-02-30",
        developer: "Dev",
        publisher: "Pub",
        eligibilityState: "eligible",
        displayOrder: -1,
        cover_art: "ftp://example.com/bad.jpg",
        youtube_video_trailer: "https://vimeo.com/12345",
      },
    ]),
  );

  await expect(page.getByText("Fix these records before importing:")).toBeVisible();
  await expect(page.getByText(/Record 1:.*release_date/)).toBeVisible();
  await expect(page.getByText(/Record 1:.*displayOrder/)).toBeVisible();
  await expect(page.getByText(/Record 1:.*cover_art/)).toBeVisible();
  await expect(page.getByText(/Record 1:.*youtube_video_trailer/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm import" })).toBeDisabled();

  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Review import" })).toHaveCount(0);
  expect(await page.locator("tr[data-game-id]").count()).toBe(rowsBefore);
});
