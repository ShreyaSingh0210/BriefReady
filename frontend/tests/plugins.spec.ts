import { test, expect } from "@playwright/test";
test("Optional plugins, inbox filters and local chat screenshot review", async ({
  page,
}) => {
  test.setTimeout(100000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const click = async (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("Create Project Brief");
  await click("Create an account");
  await page.getByLabel("Username").fill("plug" + Date.now());
  await page.getByLabel("Password", { exact: true }).fill("test-only-45678");
  await click("Create account");
  await page.getByLabel("Save conversation history").selectOption("7");
  await page.getByLabel("Full name").fill("Jordan Park");
  await page.getByLabel("Workspace name").fill("Studio");
  const actions: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/private/channels"))
      actions.push(req.postDataJSON().action);
  });
  await click("Create Workspace");
  await expect(
    page.getByText("Email · Gmail", { exact: false }).first(),
  ).toBeVisible();
  const dock = page.getByRole("button", { name: "Add plugin", exact: true });
  await expect(dock).toBeInViewport();
  await page.screenshot({ path: "../docs/screens/plugin-dashboard.png" });
  await dock.click();
  await expect(
    page.getByRole("button", { name: "Open Gmail inbox" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open Instagram inbox" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Open WhatsApp Business inbox" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create incoming webhook" }),
  ).toBeVisible();
  expect(actions).not.toContain("list");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.screenshot({ path: "../docs/screens/plugins.png" });
  await click("Open Gmail inbox");
  await expect(
    page.getByRole("combobox", { name: "Filter", exact: true }),
  ).toHaveValue("gmail");
  await click("Integrations");
  await click("Paste or upload chat");
  const fixture = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 850;
    canvas.height = 150;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 850, 150);
    ctx.fillStyle = "black";
    ctx.font = "38px Arial";
    ctx.fillText("Please build a website for our studio.", 30, 85);
    return canvas.toDataURL().split(",")[1];
  });
  const outbound: string[] = [];
  page.on("request", (r) => {
    if (
      r.method() === "POST" ||
      new URL(r.url()).origin !== new URL(page.url()).origin
    )
      outbound.push(r.url());
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from(fixture, "base64"),
  });
  const review = page.getByLabel("Review extracted text");
  await expect(review).toHaveValue(/website for our studio/i, {
    timeout: 30000,
  });
  await expect(page.getByLabel("Message from Gmail")).toHaveValue("");
  await review.fill("Please build a website.");
  await page.screenshot({ path: "../docs/screens/chat-upload.png" });
  await click("Add reviewed text");
  await expect(page.getByLabel("Message from Gmail")).toHaveValue(
    "Please build a website.",
  );
  await page.locator("input[type=file]").setInputFiles({
    name: "chat.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Include contact details."),
  });
  await expect(review).toHaveValue("Include contact details.");
  await click("Discard extraction");
  expect(outbound).toEqual([]);
  await click("Integrations");
  const form = page
    .locator(".providerGrid form")
    .filter({ hasText: "Incoming webhook" });
  await form.locator("input[name=consent]").check();
  await click("Create incoming webhook");
  await expect(
    page.getByRole("button", { name: "Copy private key" }),
  ).toHaveAttribute("type", "button");
  const url = await page.getByLabel("Endpoint", { exact: true }).inputValue();
  const key = await page.getByLabel(/Private key/).inputValue();
  if (new URL(url).origin !== new URL(page.url()).origin)
    throw Error("Only local test inboxes are supported");
  for (const [external, text] of [
    ["A", "Please design a website for a sailing academy."],
    ["B", "A private note outside the project."],
  ]) {
    const result = await page.request.post(url, {
      headers: { Authorization: "Bearer " + key },
      data: { external, sender: "Example client", thread: "intake", text },
    });
    expect(result.status()).toBe(200);
  }
  await click("Open Incoming webhook inbox");
  await page
    .locator("article")
    .filter({ hasText: "sailing academy" })
    .getByLabel("Select message")
    .check();
  await page.getByLabel("Project name").fill("Sailing school");
  await page.getByLabel("Client name").fill("School");
  await page.getByLabel(/Client-provided email/).fill("contact@example.org");
  let analyzed = 0;
  await page.route("**/api/private/studio", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    await route.fulfill({ response, json: { ...data, live: true } });
  });
  await page.route("**/api/private/suggest", async (route) => {
    const data = route.request().postDataJSON();
    expect(data.approvedText).toBe(
      "Please design a website for a sailing academy.",
    );
    expect(data.consent).toBe(true);
    expect(data.task).toBe("analysis");
    analyzed++;
    await route.fulfill({ json: { job: "test" } });
  });
  await click("Create project from selection");
  const approve = "Approve selection and generate AI brief";
  await expect(page.getByRole("button", { name: approve })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("private note outside");
  expect(analyzed).toBe(0);
  page.once("dialog", (dlg) => dlg.dismiss());
  await click(approve);
  expect(analyzed).toBe(0);
  page.once("dialog", (dlg) => dlg.accept());
  await click(approve);
  await expect.poll(() => analyzed).toBe(1);
});
