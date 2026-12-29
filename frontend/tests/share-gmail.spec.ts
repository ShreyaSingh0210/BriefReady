import { test, expect } from "@playwright/test";
for (const existing of [true, false])
  test("Gmail delivery with existing link " + existing, async ({ page }) => {
    test.skip(!process.env.VITE_GOOGLE_CLIENT_ID);
    const sent: string[] = [];
    await page.route("https://accounts.google.com/gsi/client", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: 'window.google={accounts:{oauth2:{initTokenClient(o){return {requestAccessToken(){o.callback({scope:o.scope,access_token:"test",expires_in:300})}}}}}}',
      }),
    );
    await page.route("https://gmail.googleapis.com/**", (r) => {
      if (r.request().url().endsWith("/send"))
        sent.push(
          Buffer.from(r.request().postDataJSON().raw, "base64url").toString(),
        );
      return r.fulfill({
        json: { id: "test", emailAddress: "qa@example.org" },
      });
    });
    const click = async (name: string) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await click("Create Project Brief");
    await click("Create an account");
    await page
      .getByLabel("Username")
      .fill("share" + Date.now() + Number(existing));
    await page.getByLabel("Password", { exact: true }).fill("test-only-12345");
    await click("Create account");
    await page.getByLabel("Workspace name").fill("QA");
    await click("Create Workspace");
    await click("New Project");
    await page
      .getByPlaceholder("Add text")
      .fill("A website for a bakery with cakes");
    await click("Send request");
    await page.getByLabel("Project name").fill("Bakery");
    await page.getByLabel("Client or business name").fill("Cakes");
    await page.getByLabel("Client email").fill("cakes@example.org");
    await click("Save and open project");
    await page.getByText("Client questionnaire", { exact: false }).click();
    await click("Save draft");
    await click("Approve draft");
    if (existing) await click("Approve manual sharing");
    await click("Share via Gmail");
    const cancel = page.waitForEvent("dialog").then((d) => d.dismiss());
    await click("Approve and send with Gmail");
    await cancel;
    expect(sent).toHaveLength(0);
    page.once("dialog", (d) => d.accept());
    await click("Approve and send with Gmail");
    await expect(page.getByText(/Gmail accepted the invitation/)).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("To: cakes@example.org");
    expect(
      Buffer.from(sent[0].split("\r\n\r\n")[1], "base64").toString(),
    ).toContain(await page.getByLabel("Private link").inputValue());
  });
