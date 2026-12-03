import { expect, test } from "@playwright/test";
import {
  cleanupGoForceFixture,
  goForceServiceClient,
  seedGoForceFixtureGames,
  unusedGoForceYear,
} from "./support/go-force-fixtures";

test("advancement summary updates as packs close across rounds", async ({ page }) => {
  test.setTimeout(120_000);
  const service = goForceServiceClient();
  const gotyYear = await unusedGoForceYear(service);
  const titles = [`Summary Pack Game 1 ${Date.now()}`, `Summary Pack Game 2 ${Date.now()}`];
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
    await page.getByLabel("R1 pack size").fill("1");
    await page.getByLabel(/Local Admin/).check();
    await page.getByRole("button", { name: "Create ready session" }).click();
    await page.getByRole("link", { name: "Open the facilitator screen" }).click();
    await expect(page).toHaveURL(/\/admin\/go-force\/sessions\/[^/]+$/);
    sessionId = page.url().split("/").pop() ?? "";
    await page.getByRole("button", { name: "Start session" }).click();
    await page.getByRole("button", { name: /Open next pack/ }).click();

    const player = await page.context().newPage();
    await player.goto(`/go-force/session/${sessionId}`);
    await player.getByRole("button", { name: "Select Go" }).first().click();
    await player.getByRole("button", { name: /Lock In Choices/ }).click();

    await page.reload();
    await expect(page.getByRole("region", { name: "Round 1 · Advancing so far" })).toBeVisible();
  } finally {
    await cleanupGoForceFixture(service, sessionId || null, gotyYear, titles);
  }
});
