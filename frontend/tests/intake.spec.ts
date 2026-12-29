import { test, expect } from "@playwright/test";
for (const [industry, index, question, cta] of [
  ["Cafe", 0, "How often does the menu", "Explore menu"],
  ["Fashion", 1, "How should shoppers filter", "Browse collection"],
  [
    "Metrology",
    2,
    "What outcome would make this project a success",
    "Calibration laboratory",
  ],
] as const) {
  test(
    industry + " simulated selection, draft, release and response",
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto("/");
      const click = async (name: string) =>
        page.getByText(name, { exact: true }).first().click();
      await click("Create Project Brief");
      await click("Create an account");
      await page.getByLabel("Username").fill("sim" + Date.now());
      await page
        .getByLabel("Password", { exact: true })
        .fill("testing-only-01234");
      await click("Create account");
      await page.getByLabel("Save conversation history").selectOption("7");
      await page.getByLabel("Workspace name").fill("Studio");
      await page.locator('input[name="briefs"]').check();
      await click("Create Workspace");
      await click("Add plugin");
      await click("Gmail Connection");
      await click("Select messages");
      await page.locator("summary").filter({ hasText: "Sandbox" }).click();
      await page
        .getByLabel("Example", { exact: false })
        .first()
        .selectOption({ index });
      if (index === 2)
        await page
          .getByLabel("Simulated message")
          .fill(
            "Please design a logo for our calibration laboratory. Our website is only a reference.",
          );
      await click("Simulate incoming message");
      await page.getByLabel("Select message").check();
      await page.getByLabel("Project name").fill(industry + " project");
      await page.getByLabel("Client name").fill("Fiction");
      await click("Create project from selection");
      await expect(page.getByText(question).first()).toBeVisible();
      await expect(page.locator(".mock").first()).toContainText(cta);
      if (index === 2) {
        await expect(page.locator(".mock .themeBoard")).toHaveCount(3);
        await expect(page.locator(".siteNav")).toHaveCount(0);
        await page.locator(".mock").first().click();
        await expect(
          page.getByRole("dialog", { name: "Visual theme preview" }),
        ).toBeVisible();
        await page.keyboard.press("Escape");
      }
      if (index)
        await expect(page.getByText("How often does the menu")).toHaveCount(0);
      await page.getByLabel("Client introduction").fill("Confirm our plan");
      await click("Save draft");
      await click("Approve draft");
      await expect(page.getByLabel("Private link")).toHaveCount(0);
      await click("Approve simulated send");
      const url = await page.getByLabel("Private link").inputValue();
      const client = await page.context().browser()!.newPage();
      await client.goto(url);
      await client.getByText("Send verification code").click();
      await client.getByLabel("Verification code").fill("SIMULATE");
      await client.getByText("Verify", { exact: true }).click();
      await expect(client.getByText("Confirm our plan")).toBeVisible();
      for (
        let i = 0;
        i < 8 &&
        (await client.locator(".answerField input[type=text]").count());
        i++
      ) {
        for (const field of await client
          .locator(".answerField input[type=text]")
          .all())
          await field.fill("Confirmed");
        await client.getByText("Continue", { exact: true }).click();
      }
      if (index === 2) {
        await expect(client.locator(".site")).toHaveCount(0);
        await expect(client.locator(".themeBoard").first()).toContainText(
          "Calibration laboratory",
        );
        await expect(
          client.getByText("Navigation", { exact: true }),
        ).toHaveCount(0);
        await client.getByText("Mood", { exact: true }).first().click();
        await client.setViewportSize({ width: 390, height: 844 });
        await client.locator(".themeBoard").first().scrollIntoViewIfNeeded();
        await client.screenshot({ path: "../docs/screens/themes-mobile.png" });
      }
      await client.getByText("Favourite", { exact: true }).first().click();
      await client.getByText("Continue", { exact: true }).click();
      await client.getByText("Submit answers").click();
      await expect(
        client.getByText("Your answers were delivered."),
      ).toBeVisible();
      await client.close();
      await click("Refresh");
      await click("Review updated brief");
      await click("Use in business draft");
      await expect(
        page.getByRole("textbox", { name: "Business brief", exact: true }),
      ).toHaveValue(/Confirmed/);
      await expect(
        page.getByRole("textbox", { name: "Business brief", exact: true }),
      ).toHaveValue(/Editorial/);
      page.once("dialog", (d) => d.accept());
      await click("Approve final brief");
      await expect(
        page.getByText("Final brief approved and saved"),
      ).toBeVisible();
    },
  );
}
