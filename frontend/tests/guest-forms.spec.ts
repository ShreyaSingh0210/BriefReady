import { test, expect } from "./workspace";
test("guest shares a one-use form with an independent mobile client", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(12000);
  const client = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  const click = async (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/");
  await page
    .locator("#request")
    .fill(
      "Please build a website for our boatyard with a repair booking form and gallery.",
    );
  await page
    .getByLabel("Client or business name", { exact: true })
    .fill("Harbour Repairs QA");
  await click("Create questionnaire");
  await page
    .getByLabel("Question 1", { exact: true })
    .fill("Which goal matters most?");
  await click("Approve draft");
  await expect(page.getByLabel("Client link", { exact: true })).toHaveCount(0);
  try {
    await click("Approve sharing and create link");
    const url = await page
      .getByLabel("Client link", { exact: true })
      .inputValue();
    expect(
      new URL(
        (await page.getByText("Open email draft").getAttribute("href"))!,
      ).searchParams.get("body"),
    ).toContain(url);
    await expect(page.getByRole("button", { name: "Copy invitation link" })).toBeVisible();
    await expect(page.getByText("Share via WhatsApp")).toHaveCount(0);
    client.setDefaultTimeout(12000);
    await client.goto(url);
    const open = client.getByRole("button", { name: "Open questionnaire" });
    await open.click();
    await expect(client.locator(".answerField").first()).toBeVisible();
    for (let round = 0; round < 10; round++) {
      if (
        await client
          .getByText("Other requirements or design feedback")
          .isVisible()
      )
        break;
      for (const el of await client.locator(".answerField select").all())
        await el.selectOption({ index: 1 });
      for (const el of await client.locator(".answerField input").all())
        await el.fill("Repair bookings");
      await client
        .getByRole("button", { name: "Continue", exact: true })
        .click();
    }
    await client
      .getByRole("button", { name: "Favourite", exact: true })
      .first()
      .click();
    await client
      .getByLabel("Other requirements or design feedback")
      .fill("Sea blue with large type");
    await client.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(client.getByText("Which goal matters most?")).toBeVisible();
    await client.getByRole("button", { name: "Submit answers" }).click();
    await expect(
      client.getByText("Your answers were delivered."),
    ).toBeVisible();
    await click("Refresh responses");
    await expect(page.getByText(/Response received/)).toBeVisible();
    await page.reload();
    await expect(page.locator("article pre")).toContainText(
      "Sea blue with large type",
    );
    await expect(page.locator("article pre")).toContainText("Repair bookings");
    await client.reload();
    await open.click();
    await expect(client.getByRole("alert")).toContainText("already used");
    const other = await client.request.post(
      new URL("/api/private/guest-forms", url).href,
      { headers: { "X-BriefReady": "1" }, data: { action: "list" } },
    );
    expect(await other.json()).toEqual({ items: [] });
  } finally {
    await client.close();
    page.once("dialog", (d) => d.accept());
    await click("Delete questionnaire");
    await expect(page.getByText(/Harbour Repairs QA ·/)).toHaveCount(0);
  }
});
