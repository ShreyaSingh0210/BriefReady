import { test, expect } from "@playwright/test";
test("four workspace sections retain client projects and message selection", async ({
  page,
}) => {
  test.setTimeout(125000);
  page.setDefaultTimeout(17000);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await click("Create Project Brief");
  await click("Create an account");
  await page.getByLabel("Username").fill("nav" + Date.now());
  await page.getByLabel("Password", { exact: true }).fill("testing-only-0001");
  await click("Create account");
  await page.getByLabel("Workspace name").fill("North Studio");
  await click("Create Workspace");
  const nav = page.locator(".rail button[title]");
  await expect(nav).toHaveText([
    "Overview",
    "New Project",
    "Clients",
    "Settings",
  ]);
  await click("Clients");
  await click("New project");
  await page
    .getByPlaceholder("Add text")
    .fill("A website for a clinic with appointment scheduling");
  await click("Send request");
  await page.getByLabel("Project name").fill("Appointment system");
  await page.getByLabel("Client or business name").fill("North Clinic");
  await page.getByLabel("Client email").fill("test@example.org");
  await page
    .getByPlaceholder("Add text")
    .fill("A website for a clinic with appointment scheduling");
  await click("Save and open project");
  await expect(page.getByLabel("Client request")).toHaveValue(/clinic/);
  await click("Clients");
  await page.getByLabel("Search clients").fill("North");
  await click("Open project");
  await expect(
    page.getByText("Appointment system", { exact: true }).first(),
  ).toBeVisible();
  await click("New Project");
  await click("Add");
  const choices = page.locator(".requestMenu button");
  await expect(choices).toHaveText(["Plugins", "Images"]);
  await page.keyboard.press("Enter");
  await expect(choices).toHaveText(["Gmail Connection", "Webhook"]);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Add", exact: true }),
  ).toBeFocused();
  await click("Add");
  await click("Plugins");
  await click("Gmail Connection");
  await click("Select messages");
  await expect(
    page.getByRole("combobox", { name: "Filter", exact: true }),
  ).toBeVisible();
  await click("Back to plugins");
  await expect(page.getByText("Other communication platforms")).toHaveCount(0);
  for (const [width, height, section] of [
    [390, 844, "Settings"],
    [844, 390, "Overview"],
    [360, 780, "Clients"],
  ] as const) {
    await page.setViewportSize({ width, height });
    await click("Menu");
    await expect(nav).toHaveText([
      "Overview",
      "New Project",
      "Clients",
      "Settings",
    ]);
    await page
      .locator(".rail")
      .getByRole("button", { name: section, exact: true })
      .click();
    await expect(page.locator(".rail")).toHaveCount(0);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  }
});
