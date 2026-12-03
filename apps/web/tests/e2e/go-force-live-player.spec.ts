import { expect, test, type Page } from "@playwright/test";
import {
  cleanupGoForceFixture,
  goForceServiceClient,
  seedGoForceFixtureGames,
  unusedGoForceYear,
} from "./support/go-force-fixtures";

async function signIn(page: Page, username: string, password: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("supports open self-join, self-join lock toggle, and Active/Away pack auto-close", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const service = goForceServiceClient();
  const gotyYear = await unusedGoForceYear(service);
  const titles = [`Live Join Game A ${Date.now()}`, `Live Join Game B ${Date.now()}`];
  let sessionId = "";

  try {
    await seedGoForceFixtureGames(service, gotyYear, titles);
    await signIn(page, "localadmin", "local-admin-password");
    await page.goto("/admin/go-force");
    await page.getByRole("tab", { name: "Sessions" }).click();
    await page.getByLabel("GOTY year").fill(String(gotyYear));
    await page.getByLabel(/Local Reader/).check();
    await page.getByRole("button", { name: "Create ready session" }).click();
    await page.getByRole("link", { name: "Open the facilitator screen" }).click();
    await expect(page).toHaveURL(/\/admin\/go-force\/sessions\/[^/]+$/);
    sessionId = page.url().split("/").pop() ?? "";
    await page.getByRole("button", { name: "Start session" }).click();
    await page.getByRole("button", { name: /Open next pack/ }).click();

    // Spectator signs in and self-joins mid-pack
    const spectatorCtx = await browser.newContext();
    const spectatorPage = await spectatorCtx.newPage();
    await signIn(spectatorPage, "localcontributor", "local-contributor-password");
    await spectatorPage.goto(`/go-force/session/${sessionId}`);
    await expect(spectatorPage.getByText("Watching as a spectator")).toBeVisible();
    await spectatorPage.getByRole("button", { name: "Join as Voter" }).click();
    await expect(spectatorPage.getByText(/Playing as .* \(Active\)/)).toBeVisible();

    // Local Reader locks in
    const readerCtx = await browser.newContext();
    const readerPage = await readerCtx.newPage();
    await signIn(readerPage, "localreader", "local-reader-password");
    await readerPage.goto(`/go-force/session/${sessionId}`);
    await readerPage.getByRole("button", { name: "Select Go" }).first().click();
    await readerPage.getByRole("button", { name: /Lock In Choices/ }).click();

    // Contributor steps Away -> pack auto-closes immediately!
    await spectatorPage.getByRole("button", { name: "Step Away" }).click();
    await expect(spectatorPage.getByText("You are currently Away")).toBeVisible();
    await expect(page.getByText("Final ballot")).toBeVisible();

    // Facilitator closes self-join
    await page.getByRole("button", { name: "Close self-join" }).click();
    await expect(page.getByRole("button", { name: "Open self-join" })).toBeVisible();

    await spectatorCtx.close();
    await readerCtx.close();
  } finally {
    await cleanupGoForceFixture(service, sessionId || null, gotyYear, titles);
  }
});
