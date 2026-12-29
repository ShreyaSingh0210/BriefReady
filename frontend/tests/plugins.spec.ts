import { test, expect } from "@playwright/test";
test("Gmail only, theme persistence and local screenshot review", async ({
  page,
}) => {
  test.setTimeout(150000);
  page.setDefaultTimeout(10000);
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

  await click("Create Workspace");
  await expect(page.locator(".rail")).toBeVisible();
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 850 });
    const nav = async (name: string) => {
      if (width === 375 && !(await page.locator(".rail").isVisible()))
        await click("Menu");
      await page
        .locator(".rail")
        .getByRole("button", { name, exact: true })
        .click();
    };
    for (const mode of ["day", "night"]) {
      await nav("Settings");
      await page.getByLabel("Appearance").selectOption(mode);
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
      await expect(page.locator("body")).toHaveCSS(
        "background-color",
        mode === "day" ? "rgb(252, 247, 235)" : "rgb(19, 17, 34)",
      );
      await nav("New Project");
      await click("Add");
      await click("Plugins");
      await click("Gmail Connection");
      await expect(
        page.getByRole("button", { name: "Select messages" }),
      ).toBeVisible();
      await expect(
        page.getByText(
          /Open settings|Import an email|Incoming webhook|Other communication platforms|WhatsApp|Instagram/i,
        ),
      ).toHaveCount(0);
      await nav("Overview");
      await click("New project");
      await click("Add");
      await click("Images");
      const request = page.getByPlaceholder("Add text");
      await expect(request).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      const input = page.locator(".chatUpload input");
      const review = page.getByLabel("Review extracted text");
      for (const type of ["png", "jpeg", "webp"]) {
        if (type !== "png") {
          await click("Add");
          await click("Images");
        }
        const fixture = await page.evaluate((t) => {
          const canvas = document.createElement("canvas");
          canvas.width = 850;
          canvas.height = 150;
          const c = canvas.getContext("2d")!;
          c.fillStyle = "white";
          c.fillRect(0, 0, 850, 150);
          c.fillStyle = "black";
          c.font = "38px Arial";
          c.fillText("Please build a website for our studio.", 30, 85);
          return canvas.toDataURL("image/" + t).split(",")[1];
        }, type);
        const name = "chat." + (type === "jpeg" ? "jpg" : type);
        if ((type === "jpeg") === (mode === "day")) {
          const dt = await page.evaluateHandle(
            ({ fixture, name, type }) => {
              const dt = new DataTransfer();
              dt.items.add(
                new File(
                  [Uint8Array.from(atob(fixture), (x) => x.charCodeAt(0))],
                  name,
                  { type: "image/" + type },
                ),
              );
              return dt;
            },
            { fixture, name, type },
          );
          await page
            .locator(".chatUpload")
            .dispatchEvent("drop", { dataTransfer: dt });
          await dt.dispose();
        } else
          await input.setInputFiles({
            name,
            mimeType: "image/" + type,
            buffer: Buffer.from(fixture, "base64"),
          });
        await expect(review).toHaveValue(/website for our studio/i, {
          timeout: 25000,
        });
        const img = await page.locator(".chatUpload img").boundingBox();
        expect(img!.width / img!.height).toBeCloseTo(850 / 150, 1);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        if (type === "webp") await click("Remove " + name);
        else {
          await review.fill("Edited " + type);
          await click("Add reviewed text");
          await expect(request).toHaveValue(new RegExp("Edited " + type));
        }
        await expect(page.locator(".chatUpload img")).toHaveCount(0);
      }
      await expect(request).toHaveValue("Edited png\n\nEdited jpeg");
    }
  }
  for (const [name, mimeType, size, reason] of [
    ["chat.gif", "image/gif", 20, /Unsupported/],
    ["large.png", "image/png", 10000001, /too large/],
    ["broken.jpg", "image/jpeg", 15, /Could not open/],
    ["empty.txt", "text/plain", 10, /No readable/],
  ] as const) {
    await page
      .locator(".chatUpload input")
      .setInputFiles({ name, mimeType, buffer: Buffer.alloc(size, 32) });
    await expect(page.locator(".chatUpload [role=alert]")).toHaveText(reason);
  }
});

test("Webhook import preserves approval and selected messages", async ({
  page,
}) => {
  test.setTimeout(100000);
  await page.setViewportSize({ width: 1440, height: 940 });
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
  await click("Create Workspace");
  await click("New Project");
  await click("Add");
  await click("Plugins");
  await click("Webhook");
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
