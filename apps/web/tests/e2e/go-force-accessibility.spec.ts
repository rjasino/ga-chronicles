import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import {
  cleanupGoForceFixture,
  goForceServiceClient,
  seedGoForceFixtureGames,
  unusedGoForceYear,
} from "./support/go-force-fixtures";

test("TCG pack stage and inspect modal pass axe accessibility and reduced-motion checks", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const service = goForceServiceClient();
  const gotyYear = await unusedGoForceYear(service);
  const titles = [`A11y TCG Game ${Date.now()}`];
  let sessionId = "";

  try {
    await seedGoForceFixtureGames(service, gotyYear, titles);
    await page.emulateMedia({ reducedMotion: "reduce" });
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
    await page.getByRole("button", { name: /Open next pack/ }).click();

    await page.goto(`/go-force/session/${sessionId}`);
    await expect(page.getByText(/Pack #1/)).toBeVisible();

    const scan = await new AxeBuilder({ page }).analyze();
    expect(scan.violations).toEqual([]);

    await page.getByRole("button", { name: "Inspect" }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
  } finally {
    await cleanupGoForceFixture(service, sessionId || null, gotyYear, titles);
  }
});
