import { expect, test } from "@playwright/test";

function gamesJsonFile(records: unknown[], name = "session-metadata.json") {
  return {
    name,
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(records)),
  };
}

async function signIn(page: import("@playwright/test").Page, username: string, password: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("player open-voting screen displays left cover art, platforms, release date, and new-window YouTube link", async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  const playerContext = await browser.newContext();
  const playerPage = await playerContext.newPage();

  const runId = Date.now();
  const year = 2080 + (runId % 15);
  const title = `Session Metadata Game ${runId}`;
  const trailerUrl = "https://www.youtube.com/watch?v=QdBZY2fkU-0";

  await signIn(adminPage, "localadmin", "local-admin-password");
  await adminPage.goto("/admin/go-force");
  await adminPage.getByRole("tab", { name: "Annual games" }).click();

  await adminPage.getByLabel("Games JSON file").setInputFiles(
    gamesJsonFile([
      {
        title,
        gotyYear: year,
        genre: "Action, RPG",
        platforms: ["PlayStation 5", "PC"],
        release_date: `${year}-10-15`,
        developer: "Metadata Studio",
        publisher: "Metadata Publisher",
        eligibilityState: "eligible",
        displayOrder: 0,
        cover_art: "https://example.test/session-cover.webp",
        youtube_video_trailer: trailerUrl,
      },
    ]),
  );
  await adminPage.getByRole("button", { name: "Confirm import" }).click();
  await expect(adminPage.getByText("Added 1 game. Skipped 0 duplicate games.")).toBeVisible();

  await adminPage.getByRole("tab", { name: "Sessions" }).click();
  await adminPage.getByLabel("GOTY year").last().fill(String(year));
  await adminPage.getByLabel(/Local Reader \(localreader\)/).check();
  await adminPage.getByRole("button", { name: "Create ready session" }).click();
  await adminPage.getByRole("link", { name: "Open the facilitator screen" }).click();

  await expect(adminPage).toHaveURL(/\/admin\/go-force\/sessions\/[^/]+$/);
  const sessionId = adminPage.url().split("/").pop();
  await adminPage.getByRole("button", { name: "Start session" }).click();
  await adminPage.getByRole("button", { name: /Draw next game/i }).click();
  await expect(adminPage.getByText("Voting open")).toBeVisible();

  await signIn(playerPage, "localreader", "local-reader-password");
  await playerPage.goto(`/go-force/sessions/${sessionId}`);

  await expect(playerPage.getByText("Now voting")).toBeVisible();
  const coverImage = playerPage.getByRole("img", { name: `Cover art for ${title}` });
  const heading = playerPage.getByRole("heading", { name: title });
  await expect(coverImage).toBeVisible();
  await expect(heading).toBeVisible();

  const coverBox = await coverImage.boundingBox();
  const headingBox = await heading.boundingBox();
  expect(coverBox).not.toBeNull();
  expect(headingBox).not.toBeNull();
  expect((coverBox?.x ?? 0) + (coverBox?.width ?? 0)).toBeLessThanOrEqual((headingBox?.x ?? 0) + 4);

  await expect(playerPage.getByText("PlayStation 5, PC")).toBeVisible();
  await expect(playerPage.getByText(`${year}-10-15`)).toBeVisible();

  const trailerLink = playerPage.getByRole("link", {
    name: `Watch trailer for ${title} on YouTube (opens in a new window)`,
  });
  await expect(trailerLink).toHaveAttribute("href", trailerUrl);
  await expect(trailerLink).toHaveAttribute("target", "_blank");
  await expect(trailerLink).toHaveAttribute("rel", "noopener noreferrer");

  await adminContext.close();
  await playerContext.close();
});
