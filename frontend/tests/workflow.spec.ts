import { test, expect } from "@playwright/test";
test("workspace navigation, editable form, autosave, preview isolation and revoked invitation", async ({
  page,
}) => {
  test.setTimeout(105000);
  const shot = async (name: string) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: "../docs/screens/" + name + ".png",
      animations: "disabled",
      mask: [page.getByLabel("Outgoing message")],
    });
  };
  const fit = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.goto("/");
  await page.getByText("Create Project Brief").click();
  await page.getByText("Create an account").click();
  await page.getByLabel("Username").fill("studio" + Date.now());
  await page.getByLabel("Password", { exact: true }).fill("local-fixture-only");
  await click("Create account");
  await page.getByLabel("Full name").fill("Jordan Park");
  await page.getByLabel("Save conversation history").selectOption("7");
  await page.getByLabel("Workspace name").fill("Studio North");
  await click("Create Workspace");
  await page.getByRole("heading", { name: /Welcome back/ }).waitFor();
  await click("New Project");
  await click("Add");
  await click("Plugins");
  await click("Gmail Connection");
  await page.getByRole("heading", { name: "Gmail Connection" }).waitFor();
  await shot("integrations");
  await click("Select messages");
  await page.locator("summary").filter({ hasText: "Sandbox" }).click();
  await click("Simulate incoming message");
  await page.getByLabel("Select message").waitFor();
  await page.locator("summary").filter({ hasText: "Sandbox" }).click();
  await page.getByLabel("Search conversations").fill("Bean House");
  await click("Select entire conversation");
  await page.getByLabel("Project name").fill("Bean House website");
  await page.getByLabel("Client name").fill("Bean House");
  await shot("inbox");
  await click("Create project from selection");
  await page.getByLabel("Question text").waitFor();
  await page
    .getByLabel("Question text")
    .fill("Which booking option would you like?");
  await page.getByLabel("Field type").selectOption("select");
  await page.getByLabel("Option 1", { exact: true }).fill("Reserve online");
  await page.getByLabel("Option 2", { exact: true }).fill("Book by phone");
  await page.getByLabel("Section", { exact: true }).fill("Reservations");
  await shot("editor");
  await expect(page.getByText(/Saved version validated/)).toBeVisible({
    timeout: 14000,
  });
  await page.reload();
  await page.getByText("Bean House website", { exact: true }).first().waitFor();
  await shot("overview");
  await page.locator(".projectTile").first().click();
  await expect(page.getByLabel("Question text")).toHaveValue(
    "Which booking option would you like?",
  );
  await click("Design concepts");
  await expect(page.locator(".sample")).toHaveCount(3);
  await click("Compare designs");
  await shot("designs");
  await click("Enlarge Editorial");
  await click("Mobile");
  await page.keyboard.press("Escape");
  await click("Edit design");
  await page.getByLabel("Headline").fill("Every cup tells a story");
  await click("Save draft");
  await click("Client questionnaire");
  await click("Preview form");
  await expect(
    page.getByText("Preview only", { exact: false }).first(),
  ).toBeVisible();
  await expect(page.getByLabel(/Which booking option/)).toBeVisible();
  await click("Back to editor");
  await click("Approve draft");
  await expect(page.getByLabel("Outgoing message")).toBeVisible();
  await shot("delivery");
  const first = (await page.getByLabel("Outgoing message").inputValue()).match(
    /https?:\/\/\S+/,
  )![0];
  page.once("dialog", (d) => d.accept());
  await click("Cancel delivery");
  await expect(page.getByLabel("Question text")).toBeVisible();
  const result = await page.request.post("/api/private/client", {
    headers: { "X-BriefReady": "1" },
    data: { action: "challenge", token: first.split("#invite=")[1] },
  });
  expect(result.status()).toBe(403);
  await click("Approve draft");
  await click("Approve simulated send");
  const link = await page.getByLabel("Private link").inputValue();
  expect(link).not.toBe(first);
  const client = await page
    .context()
    .browser()!
    .newPage({ viewport: { width: 390, height: 844 } });
  await client.goto(link);
  await client.getByText("Send verification code").click();
  await client.getByLabel("Verification code").fill("SIMULATE");
  await client.getByRole("button", { name: "Verify", exact: true }).click();
  await client.getByLabel(/Which booking option/).selectOption({ index: 1 });
  await client.screenshot({ path: "../docs/screens/client-mobile.png" });
  expect(
    await client.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await client.close();
  await click("History");
  await expect(
    page.getByText("Draft approved", { exact: true }).first(),
  ).toBeVisible();
  await page.setViewportSize({ width: 360, height: 780 });
  await fit();
  await click("Menu");
  await page
    .locator(".rail")
    .getByRole("button", { name: "Overview", exact: true })
    .click();
  await fit();
  await shot("overview-mobile");
  await page.setViewportSize({ width: 844, height: 390 });
  await fit();
});
