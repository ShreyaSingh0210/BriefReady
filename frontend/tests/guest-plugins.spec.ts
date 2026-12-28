import { test, expect } from "./workspace";
test("guest uploads and isolated inbox selection never trigger automatic AI", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const click = async (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const calls: string[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST") calls.push(new URL(req.url()).pathname);
  });
  await click("Add plugin");
  await expect(
    page.getByRole("button", { name: "Open Gmail inbox" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open Instagram inbox" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Import WhatsApp chat" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await click("Import WhatsApp chat");
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "WhatsApp.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Please create a logo."),
    });
  await click("Add reviewed text");
  await expect(page.locator("#request")).toHaveValue("Please create a logo.");
  await page.locator("#request").fill("");
  await click("Add plugin");
  const form = page
    .locator(".providerGrid form")
    .filter({ hasText: "Incoming webhook" });
  await form.locator("input[name=consent]").check();
  await click("Create incoming webhook");
  const url = await page.getByLabel("Endpoint", { exact: true }).inputValue();
  const key = await page.getByLabel(/Private key/).inputValue();
  if (new URL(url).origin !== new URL(page.url()).origin)
    throw Error("Local test only");
  for (const [external, text] of [
    ["1", "Please build us a website."],
    ["2", "Unrelated private message"],
  ]) {
    const res = await page.request.post(url, {
      headers: { Authorization: "Bearer " + key },
      data: { external, sender: "Sample", thread: "one", text },
    });
    expect(res.status()).toBe(200);
  }
  await click("Open Incoming webhook inbox");
  await page
    .locator("article")
    .filter({ hasText: "build us" })
    .getByLabel("Select message")
    .check();
  await click("Use selected messages");
  await expect(page.locator("#request")).toHaveValue(
    "Please build us a website.",
  );
  await click("Add plugin");
  await click("Clear guest inbox");
  await expect(page.getByText(/Guest inbox cleared/)).toBeVisible();
  expect(calls.every((p) => p.startsWith("/api/private/guest-"))).toBe(true);
});
