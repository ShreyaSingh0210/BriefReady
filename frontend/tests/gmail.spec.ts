import { test, expect } from "@playwright/test";
for (const guest of [true, false])
  test(
    (guest ? "guest" : "workspace") +
      " Gmail loads only selected bodies and requires manual analysis",
    async ({ page }) => {
      test.skip(
        !process.env.VITE_GOOGLE_CLIENT_ID,
        "Requires browser Gmail configuration",
      );
      await page.setViewportSize({ width: 390, height: 844 });
      const full: string[] = [];
      const sent: string[] = [];
      page.on("request", (req) => {
        if (
          req.method() === "POST" &&
          req.postData()?.includes("Private example")
        )
          sent.push(req.url());
      });
      await page.route("https://accounts.google.com/gsi/client", (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: `window.google={accounts:{oauth2:{initTokenClient(o){return {requestAccessToken(){o.callback({scope:o.scope,access_token:"test-only",expires_in:300})}}}}}}`,
        }),
      );
      await page.route("https://gmail.googleapis.com/**", (route) => {
        const url = new URL(route.request().url());
        const id = url.pathname.split("/").pop();
        if (url.searchParams.get("format") === "full") full.push(id!);
        return route.fulfill({
          json:
            id === "messages"
              ? { messages: [{ id: "one" }, { id: "two" }] }
              : url.searchParams.get("format") === "full"
                ? {
                    payload: {
                      mimeType: "text/plain",
                      body: {
                        data: Buffer.from("Private example " + id).toString(
                          "base64url",
                        ),
                      },
                    },
                  }
                : {
                    payload: {
                      headers: [{ name: "Subject", value: "Test " + id }],
                    },
                  },
        });
      });
      if (guest)
        await page.addInitScript(() =>
          sessionStorage.setItem("briefready.workspace", "Test workspace"),
        );
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      const click = async (name: string) =>
        page.getByRole("button", { name, exact: true }).click();
      if (!guest) {
        await click("Create Project Brief");
        await click("Create an account");
        await page.getByLabel("Username").fill("plug" + Date.now());
        await page
          .getByLabel("Password", { exact: true })
          .fill("test-only-45678");
        await click("Create account");
        await page.getByLabel("Save conversation history").selectOption("7");
        await page.getByLabel("Full name").fill("Jordan Park");
        await page.getByLabel("Workspace name").fill("Studio");
        await click("Create Workspace");
      }
      if (guest) {
        await click("Add");
        await click("Plugins");
        await click("Gmail Connection");
      } else await click("Add plugin");
      if (!guest) await click("Gmail Connection");
      await click("Connect Gmail");
      await click("Choose Google account");
      await click("Search messages");
      await page.getByLabel(/Test one/).check();
      expect(full).toEqual([]);
      await click("Review selected emails");
      await expect(page.getByLabel(/Review and remove/)).toHaveValue(
        "Private example one",
      );
      expect(full).toEqual(["one"]);
      await click("Use reviewed text");
      await expect(
        page.locator(guest ? "#request" : "#new-project-request"),
      ).toHaveValue("Private example one");
      expect(sent).toEqual([]);
      if (!guest) return;
      await click("Add");
      await click("Plugins");
      await click("Gmail Connection");
      await expect(
        page.getByRole("button", { name: "Choose Google account" }),
      ).toBeVisible();
    },
  );
test("public Gmail window closes even in an open guest tab", async ({
  page,
}) => {
  test.skip(
    process.env.VITE_GOOGLE_CLIENT_ID !==
      "637751142270-81vf7k80surhcgju1jpd3q137ogucnk1.apps.googleusercontent.com",
    "Only the judging client has an expiry",
  );
  await page.clock.setFixedTime(new Date("2026-12-30T00:00:00Z"));
  await page.addInitScript(() =>
    sessionStorage.setItem("briefready.workspace", "Test workspace"),
  );
  await page.goto("/");
  for (const name of ["Add", "Plugins", "Gmail Connection"])
    await page.getByRole("button", { name, exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Connect Gmail" }),
  ).toBeVisible();
  await page.clock.setFixedTime(new Date("2027-01-01T18:56:00Z"));
  await expect(
    page.getByText(/temporary Gmail connection window has ended/),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect Gmail" })).toHaveCount(
    0,
  );
});
