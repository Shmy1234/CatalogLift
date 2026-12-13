import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import sharp from "sharp";
import postgres from "postgres";
import { mkdirSync } from "node:fs";
const db = postgres(process.env.DATABASE_URL!);
const issues: string[] = [];
async function audit(page: Page) {
  await expect(page.locator("h1")).toBeVisible();
  const result = await new AxeBuilder({ page }).analyze();
  for (const v of result.violations.filter((v) =>
    ["serious", "critical"].includes(v.impact || ""),
  ))
    issues.push(page.url() + " " + v.id + " " + v.nodes[0].target);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
test.afterAll(async () => {
  await db.end();
});
test("guest ranking, listing, audit, library and quota", async ({ page }) => {
  await db`delete from usage where id like '%:ai:cataloglift-demo'`;
  await page.goto("/app");
  await expect(page).toHaveURL(/sign-in/);
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await audit(page);
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+j");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  for (const path of [
    "search",
    "catalog",
    "enrichment-runs",
    "quality-report",
    "settings",
    "library",
  ]) {
    await page.goto("/app/" + path);
    await audit(page);
    if (path === "library") {
      await page.getByText("Getting started").click();
      await audit(page);
      await expect(
        page.getByText("Duplicate to my workspace").first(),
      ).toBeVisible();
      continue;
    }
    if (path === "settings") continue;
    await page.goto("/app/" + path + "/mug");
    await audit(page);
    await page.evaluate(() => document.fonts.ready);
    if (path !== "catalog") {
      const box = await page.locator("main").boundingBox();
      await sharp(
        await page.screenshot({
          clip: {
            x: box!.x,
            y: box!.y,
            width: box!.width,
            height: (box!.width * 480) / 920,
          },
        }),
      )
        .resize(920, 480)
        .webp({ quality: 92 })
        .toFile("public/brand/" + path + ".webp");
    }
  }
  await page.goto("/app/ask");
  await audit(page);
  const ask = page
    .locator("main")
    .getByRole("button", { name: "Ask about product" });
  await ask.click();
  await expect(page.locator("main")).toContainText("local preview");
  await expect(page.getByText(/Source ·/)).toHaveAttribute("href", /sku-0001/);
  await ask.click();
  await expect(page.locator("main")).toContainText("Daily limit reached");
  await db`delete from usage where id like '%:ai:cataloglift-demo'`;
  expect(issues).toEqual([]);
});
test("account, nested folders and saved run", async ({ page }) => {
  const email = crypto.randomUUID() + "@example.com";
  try {
    await page.goto("/sign-up");
    await audit(page);
    await page.getByLabel("Name").fill("Test merchant");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("example-passphrase");
    await page.getByRole("button", { name: "Sign up" }).click();
    await expect(page).toHaveURL(/\/app$/);
    await page.goto("/app/library");
    await page.getByText("Getting started").click();
    await expect(page.locator(".entry")).toHaveCount(3);
    await page.getByLabel("Folder name").fill("Mugs");
    await page.getByText("New folder").click();
    await page.getByRole("link", { name: "Mugs" }).waitFor();
    const row = page.locator(".entry").filter({ hasText: "ceremic mug" });
    await row.getByRole("button").click();
    await expect(row.getByRole("button")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await row.getByText("Organize").click();
    await row.getByLabel("Move to").selectOption({ label: "Mugs" });
    await expect(row).toHaveCount(0);
    const dragged = page
      .locator(".entry")
      .filter({ has: page.getByRole("link", { name: "ceramic mug", exact: true }) });
    const folder = page
      .locator(".entry")
      .filter({ has: page.getByRole("link", { name: "Mugs", exact: true }) });
    await dragged.dragTo(folder);
    await expect(dragged).toHaveCount(0);
    await page.getByRole("link", { name: "Mugs" }).click();
    await expect(row).toHaveCount(1);
    await expect(dragged).toHaveCount(1);
    await dragged.dragTo(page.locator("main nav a", { hasText: "Library" }));
    await expect(dragged).toHaveCount(0);
    await page.locator("main nav a", { hasText: "Library" }).click();
    await expect(dragged).toHaveCount(1);
    await page.getByText("Grid", { exact: true }).click();
    await expect(page.locator(".tiles")).toBeVisible();
    await page.getByText("Sign out", { exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/sign-in?copy=lamp");
    await audit(page);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("example-passphrase");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByText("Save demo copy").click();
    await expect(
      page.getByRole("link", { name: "compact lamp" }),
    ).toBeVisible();
  } finally {
    await db`delete from users where email=${email}`;
  }
});
test("public pages, scenarios and themes", async ({ page }) => {
  mkdirSync("docs/screenshots", { recursive: true });
  for (const path of ["/ai", "/privacy", "/terms", "/sign-in"]) {
    await page.goto(path);
    await audit(page);
  }
  for (const width of [1440, 390])
    for (const theme of ["light", "dark"] as const) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 940 });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto("/");
      await audit(page);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.images].map((i) => {
            i.loading = "eager";
            return i.decode();
          }),
        );
      });
      await page.screenshot({
        path:
          "docs/screenshots/" +
          (width === 390 ? "phone" : "desktop") +
          "-" +
          theme +
          ".png",
        fullPage: true,
      });
    }
  await page.getByLabel("Next use case").click();
  await page.getByText("Open in demo").click();
  await expect(page).toHaveURL(/enrichment-runs\/mug/);
  await audit(page);
  expect(issues).toEqual([]);
});
