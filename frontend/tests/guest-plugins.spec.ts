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
  await click("Add");
  await click("Plugins");
  await click("Gmail Connection");
  await expect(
    page.getByRole("button", { name: "Select messages" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      /Incoming webhook|Other communication platforms|Import an email|Open settings/,
    ),
  ).toHaveCount(0);
  await click("Back to New Project");
  await click("Add");
  await click("Images");
  await page.locator("input[type=file]").setInputFiles({
    name: "WhatsApp.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Please create a logo."),
  });
  await click("Add reviewed text");
  await expect(page.locator("#request")).toHaveValue("Please create a logo.");
  await page.locator("#request").fill("");
  await click("Add");
  await click("Plugins");
  await click("Gmail Connection");
  await page.route("**/api/private/guest-channels", async (route) => {
    if (route.request().postDataJSON().action !== "list")
      return route.continue();
    await route.fulfill({
      json: {
        connections: [],
        messages: ["Please build us a website.", "Private note"].map(
          (text, i) => ({
            text,
            id: String(i),
            sender: "Sample",
            subject: "Client request",
            channel: "gmail",
            thread: "one",
            received: 100,
            status: "New",
            verdict: {
              classification: "UNCERTAIN",
              reason: "",
              quote: "",
              confidence: 0,
            },
          }),
        ),
      },
    });
  });
  await click("Select messages");
  await page
    .locator("article")
    .filter({ hasText: "build us" })
    .getByLabel("Select message")
    .check();
  await click("Use selected messages");
  await expect(page.locator("#request")).toHaveValue(
    "Please build us a website.",
  );
  await click("Add");
  await click("Plugins");
  await click("Gmail Connection");
  await click("Clear guest inbox");
  await expect(page.getByText(/Guest inbox cleared/)).toBeVisible();
  expect(calls.every((p) => p.startsWith("/api/private/guest-"))).toBe(true);
});
