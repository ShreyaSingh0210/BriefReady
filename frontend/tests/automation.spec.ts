import { test, expect } from "@playwright/test";
for (const mode of ["self", "guest", "workspace", "selected"]) {
  test("Gmail automation " + mode, async ({ page, browser }) => {
    test.skip(
      !process.env.VITE_GOOGLE_CLIENT_ID,
      "Requires browser Gmail configuration",
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (mode !== "workspace")
      await page.addInitScript(() =>
        sessionStorage.setItem("briefready.workspace", "Judge"),
      );
    const classified: string[] = [];
    const sends: string[] = [];
    let history = 0,
      ai = 0;
    const inbox = "judge@example.com",
      recipient = mode === "self" ? inbox : "client@example.org";
    await page.route("https://accounts.google.com/gsi/client", (r) =>
      r.fulfill({
        contentType: "application/javascript",
        body: 'window.google={accounts:{oauth2:{initTokenClient(o){return {requestAccessToken(){o.callback({scope:o.scope,access_token:"test",expires_in:300})}}}}}}',
      }),
    );
    await page.route("**/api/private/intake-check", (r) => {
      classified.push(r.request().postDataJSON().text);
      return r.fulfill({
        json: { new: !r.request().postDataJSON().text.includes("family") },
      });
    });
    page.on("request", (r) => {
      if (r.url().endsWith("/api/analyze")) ai++;
    });
    await page.route("https://gmail.googleapis.com/**", async (r) => {
      const path = new URL(r.request().url()).pathname.split("/").pop();
      if (path === "messages")
        return r.fulfill({ json: { messages: [{ id: "job" }] } });
      if (path === "profile")
        return r.fulfill({ json: { emailAddress: inbox, historyId: "500" } });
      if (path === "send") {
        sends.push(
          Buffer.from(r.request().postDataJSON().raw, "base64url").toString(),
        );
        return r.fulfill({ json: { id: "self" } });
      }
      if (path === "history") {
        history++;
        expect(
          new URL(r.request().url()).searchParams.get("startHistoryId"),
        ).toBe(history === 1 ? "500" : "501");
        return r.fulfill({
          json: {
            historyId: "501",
            history: [
              {
                messagesAdded: ["personal", "job", "job"].map((id) => ({
                  message: { id },
                })),
              },
            ],
          },
        });
      }
      const sample =
        "I need a modern e-commerce website with a homepage, product page and contact page. Customers should be able to order products online. I need it ASAP.";
      return r.fulfill({
        json: {
          labelIds: ["INBOX"],
          payload: {
            mimeType: "text/plain",
            headers: [
              { name: "From", value: recipient },
              {
                name: "Subject",
                value:
                  mode === "self" ? "BriefReady judge test" : "Design enquiry",
              },
            ],
            body: {
              data: Buffer.from(
                path === "personal"
                  ? "Family plans for a family gathering"
                  : mode === "selected"
                    ? sample.replace(
                        "modern e-commerce",
                        "modern\r\ne-commerce",
                      ) + " Private note"
                    : sample,
              ).toString("base64url"),
            },
          },
        },
      });
    });
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).first().click();
    await page.goto("/");
    if (mode === "workspace") {
      await click("Create Project Brief");
      await click("Create an account");
      await page.getByLabel("Username").fill("auto" + Date.now());
      await page
        .getByLabel("Password", { exact: true })
        .fill("test-only-password");
      await click("Create account");
      await page.getByLabel("Workspace name").fill("Studio");
      await page.getByLabel("Save conversation history").selectOption("7");
      await click("Create Workspace");
    }
    if (mode === "workspace") {
      await click("Add plugin");
      await click("Gmail Connection");
    } else {
      await click("Add");
      await click("Plugins");
      await click("Gmail Connection");
    }
    await click("Connect Gmail");
    await click("Choose Google account");
    expect(history).toBe(0);
    expect(sends.length).toBe(0);
    page.on("dialog", (d) => d.accept());
    if (mode === "selected") {
      await click("Search messages");
      await page.getByRole("checkbox", { name: /Design enquiry/ }).check();
      await click("Review selected emails");
      const reviewed = page.getByLabel(/Review and remove/);
      await expect(reviewed).toHaveValue(/e-commerce/);
      await expect(reviewed).toHaveValue(/Private note$/);
      const edited = (await reviewed.inputValue()).replace(" Private note", "");
      await reviewed.fill(edited);
      expect(classified).toEqual([]);
      await click("Run AI on reviewed email");
      await expect(
        page.getByText(/New project request detected/),
      ).toBeVisible();
      expect(edited).toContain("modern\ne-commerce");
      expect(classified).toEqual([edited.replace("\n", " ")]);
      expect(history).toBe(0);
    } else if (mode === "self") {
      await click("Send test email to myself");
      expect(sends.length).toBe(0);
      await click("Cancel test");
      await click("Send test email to myself");
      await click("Confirm and send test email");
    } else {
      await click("Enable automatic intake");
      await click("Check now");
    }
    await expect(
      page.getByRole("button", { name: "Approve form", exact: true }),
    ).toBeVisible();
    expect(ai).toBe(1);
    expect(sends.length).toBe(mode === "self" ? 1 : 0);
    await click("Approve form");
    await expect(
      page.getByRole("button", { name: "Approve and send with Gmail" }),
    ).toBeVisible();
    expect(sends.length).toBe(mode === "self" ? 1 : 0);
    await click("Approve and send with Gmail");
    await expect(page.getByText(/Gmail accepted the invitation/)).toBeVisible();
    const mime = sends.at(-1)!;
    expect(mime).toContain("To: " + recipient + "\r\n");
    const link = Buffer.from(mime.split("\r\n\r\n")[1], "base64")
      .toString()
      .match(/https?:\/\/[^\s]+/)![0];
    expect(link).toContain(mode === "workspace" ? "#invite=" : "#guest=");
    if (mode === "workspace") {
      await click("Review client project");
      await expect(
        page.getByText("Design enquiry", { exact: true }).first(),
      ).toBeVisible();
      return;
    }
    const client = await browser.newPage();
    await client.goto(link);
    await client.getByRole("button", { name: "Open questionnaire" }).click();
    await client.locator(".answerField").first().waitFor();
    while (await client.locator(".answerField").count()) {
      for (const el of await client.locator(".answerField select").all())
        await el.selectOption({ index: 1 });
      for (const el of await client.locator(".answerField input").all())
        await el.fill("Test response");
      await client
        .getByRole("button", { name: "Continue", exact: true })
        .click();
    }
    await client.getByRole("button", { name: "Continue", exact: true }).click();
    await client.getByRole("button", { name: "Submit answers" }).click();
    await expect(
      client.getByText("Your answers were delivered."),
    ).toBeVisible();
    await client.close();
    await click("Refresh responses");
    await click("Approve responses");
    await expect(page.getByText("Responses approved").first()).toBeVisible();
    await click("Delete questionnaire");
  });
}
