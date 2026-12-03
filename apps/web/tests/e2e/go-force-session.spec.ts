import { expect, test, type Page } from "@playwright/test";

async function signInAdmin(page: Page) {
  await page.goto("/sign-in");
  await page.getByLabel("Username").fill("localadmin");
  await page.getByLabel("Password").fill("local-admin-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("a roster completes TCG pack rounds, auto-closes on lock-in, and declares a GOTY winner", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await signInAdmin(page);
  await page.goto("/admin/go-force");
  await page.getByRole("tab", { name: "Annual games" }).click();

  const gotyYear = 2030 + (Date.now() % 60);
  const runId = Date.now();
  const fixtureTitles = Array.from(
    { length: 4 },
    (_, index) => `Pack Fixture Game ${runId}-${index + 1}`,
  );

  for (const title of fixtureTitles) {
    await page.getByLabel("Game title").fill(title);
    await page.getByLabel("GOTY year").fill(String(gotyYear));
    await page.getByRole("button", { name: "Add game" }).click();
    await expect(page.getByText(`Saved ${title}.`)).toBeVisible();
  }

  await page.getByRole("tab", { name: "Sessions" }).click();
  await page.getByLabel("GOTY year").fill(String(gotyYear));
  await page.getByLabel("R1 pack size").fill("4");
  await page.getByLabel("R2 pack size").fill("2");
  await page.getByLabel("R3 pack size").fill("2");
  await page.getByLabel(/Local Reader/).check();
  await page.getByRole("button", { name: "Create ready session" }).click();
  await expect(page.getByRole("link", { name: "Open the facilitator screen" })).toBeVisible();
  await page.getByRole("link", { name: "Open the facilitator screen" }).click();
  await expect(page).toHaveURL(/\/admin\/go-force\/sessions\/[^/]+$/);

  await page.getByRole("button", { name: "Start session" }).click();
  await expect(page.getByText("Round 1 of 3")).toBeVisible();

  const playerContext = await browser.newContext();
  const playerPage = await playerContext.newPage();
  await playerPage.goto("/sign-in");
  await playerPage.getByLabel("Username").fill("localreader");
  await playerPage.getByLabel("Password").fill("local-reader-password");
  await playerPage.getByRole("button", { name: "Sign in" }).click();
  await playerPage.goto(page.url().replace("/admin/go-force/sessions/", "/go-force/session/"));

  // Round 1: open 4-card pack, select 2 Go, lock in -> auto-closes into Round 2
  await page.getByRole("button", { name: /Open next pack/ }).click();
  await expect(playerPage.getByText(/Pack #1/)).toBeVisible();
  const r1Buttons = playerPage.getByRole("button", { name: "Select Go" });
  await r1Buttons.nth(0).click();
  await r1Buttons.nth(1).click();
  await playerPage.getByRole("button", { name: /Lock In Choices/ }).click();
  await expect(page.getByText("Round 2 of 3")).toBeVisible();

  // Round 2: open 2-card pack, select 1 Go, lock in -> auto-closes into Round 3
  await page.getByRole("button", { name: /Open next pack/ }).click();
  await expect(playerPage.getByText(/Pack #1/)).toBeVisible();
  await playerPage.getByRole("button", { name: "Select Go" }).first().click();
  await playerPage.getByRole("button", { name: /Lock In Choices/ }).click();
  await expect(page.getByText("Round 3 of 3")).toBeVisible();

  // Round 3: open 1-card pack, select 1 Go, lock in -> auto-closes into Final Ballot
  await page.getByRole("button", { name: /Open next pack/ }).click();
  await expect(playerPage.getByText(/Pack #1/)).toBeVisible();
  await playerPage.getByRole("button", { name: "Select Go" }).first().click();
  await playerPage.getByRole("button", { name: /Lock In Choices/ }).click();
  await expect(page.getByRole("heading", { name: "Final ballot" })).toBeVisible();

  // Final Ballot: submit -> auto-closes into Complete
  await playerPage.getByLabel("Your GOTY finalist").selectOption({ index: 1 });
  await playerPage.getByRole("button", { name: "Submit final ballot" }).click();
  await expect(playerPage.getByText("The GOTY has been decided")).toBeVisible();

  await playerContext.close();
});
