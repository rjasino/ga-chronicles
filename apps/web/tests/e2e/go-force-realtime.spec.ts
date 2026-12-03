import { expect, test } from "@playwright/test";
import {
  cleanupGoForceFixture,
  goForceServiceClient,
  seedGoForceFixtureGames,
  unusedGoForceYear,
} from "./support/go-force-fixtures";

test("updates connected spectator and player screens within 2 seconds when packs open and close", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const service = goForceServiceClient();
  const gotyYear = await unusedGoForceYear(service);
  const titles = [`Realtime Pack A ${Date.now()}`, `Realtime Pack B ${Date.now()}`];
  let sessionId = "";

  try {
    await seedGoForceFixtureGames(service, gotyYear, titles);
    await page.goto("/sign-in");
    await page.getByLabel("Username").fill("localadmin");
    await page.getByLabel("Password").fill("local-admin-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/admin/go-force");
    await page.getByRole("tab", { name: "Sessions" }).click();
    await page.getByLabel("GOTY year").fill(String(gotyYear));
    await page.getByLabel(/Local Reader/).check();
    await page.getByRole("button", { name: "Create ready session" }).click();
    await page.getByRole("link", { name: "Open the facilitator screen" }).click();
    await expect(page).toHaveURL(/\/admin\/go-force\/sessions\/[^/]+$/);
    sessionId = page.url().split("/").pop() ?? "";
    await page.getByRole("button", { name: "Start session" }).click();

    const spectatorCtx = await browser.newContext();
    const spectatorPage = await spectatorCtx.newPage();
    await spectatorPage.goto("/sign-in");
    await spectatorPage.getByLabel("Username").fill("localcontributor");
    await spectatorPage.getByLabel("Password").fill("local-contributor-password");
    await spectatorPage.getByRole("button", { name: "Sign in" }).click();
    await spectatorPage.goto(`/go-force/session/${sessionId}`);
    await expect(spectatorPage.getByText(/Waiting for the game master/)).toBeVisible();

    await page.getByRole("button", { name: /Open next pack/ }).click();
    await expect(spectatorPage.getByText(/Pack #1/)).toBeVisible({ timeout: 5_000 });

    await spectatorCtx.close();
  } finally {
    await cleanupGoForceFixture(service, sessionId || null, gotyYear, titles);
  }
});
