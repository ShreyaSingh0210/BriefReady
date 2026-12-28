import { test, expect } from "./workspace";
test("Guest designs follow request scope and stay with a manual draft", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const request = page.locator("#request");
  await request.fill(
    "Design a logo for our hydroponic farm. Refer to our website.",
  );
  await page.getByLabel("Industry (optional)").fill("Hydroponic farming");
  await page.getByLabel("Business name (optional)").fill("Leaf Room");
  await page.getByRole("button", { name: "Preview designs" }).click();
  await expect(page.locator(".mock .themeBoard")).toHaveCount(3);
  await expect(page.locator(".mock").first()).toContainText("Leaf Room");
  await expect(page.locator(".siteNav")).toHaveCount(0);
  await page.getByRole("button", { name: "Mood", exact: true }).first().click();
  await page.locator(".mock").first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: "../docs/screens/guest-themes.png" });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByText("Continue manually").click();
  await expect(page.getByText("✓ Mood").first()).toBeVisible();
  await page.getByText("Generate brief", { exact: true }).click();
  await page.getByText("Add preferences to draft").click();
  await expect(
    page.getByRole("textbox", { name: "Design preferences", exact: true }),
  ).toHaveValue(/Hydroponic farming/);
  page.once("dialog", (d) => d.accept());
  await page.getByText("Reset project").click();
  await expect(page.locator(".themeBoard")).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 860 });
  await request.fill("Build a website for our robotics workshop.");
  await page.getByText("Preview designs", { exact: true }).click();
  await expect(page.locator(".mock .siteNav")).toHaveCount(3);
  await expect(page.locator(".themeBoard")).toHaveCount(0);
  await page.locator(".mock").first().click();
  await page.getByRole("button", { name: "Mobile", exact: true }).click();
  await page.keyboard.press("Escape");
  await page.getByText("Edit design", { exact: true }).first().click();
  await page.getByLabel("Headline", { exact: true }).fill("Explore robotics");
  await expect(page.locator(".mock").first()).toContainText("Explore robotics");
  await request.fill("Design our packaging.");
  await expect(page.locator(".siteNav")).toHaveCount(0);
});
