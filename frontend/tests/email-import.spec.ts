import { test, expect } from "./workspace";
test("guest imports an email locally and excludes attachments before analysis", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const leaks: string[] = [];
  page.on("request", (r) => {
    if (
      /accounts.google.com|gmail.googleapis.com|tracker.invalid|\/api\/analyze/.test(
        r.url(),
      ) ||
      r.postData()?.includes("boatyard")
    )
      leaks.push(r.url());
  });
  await page.goto("/");
  const click = async (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Add plugin");
  const input = page.getByLabel(/Choose a downloaded email/);
  await input.setInputFiles({
    name: "bad.eml",
    mimeType: "message/rfc822",
    buffer: Buffer.from("bad"),
  });
  await expect(page.getByText(/Could not extract message/)).toBeVisible();
  const eml = [
    "From: Client <ignored@example.com>",
    "Subject: Boatyard",
    "MIME-Version: 1.0",
    'Content-Type: multipart/mixed; boundary="example"',
    "",
    "--example",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from("Our boatyard needs a website. Private details").toString(
      "base64",
    ),
    "--example",
    "Content-Type: text/plain",
    'Content-Disposition: attachment; filename="notes.txt"',
    "",
    "Exclude this attachment",
    "--example--",
    "",
  ].join("\r\n");
  await input.setInputFiles({
    name: "request.eml",
    mimeType: "message/rfc822",
    buffer: Buffer.from(eml),
  });
  const review = page.getByLabel("Paste or review email text");
  await expect(review).toHaveValue(
    "Our boatyard needs a website. Private details",
  );
  await review.fill("Our boatyard needs a website.");
  await click("Use reviewed email");
  await expect(page.locator("#request")).toHaveValue(
    "Our boatyard needs a website.",
  );
  expect(leaks).toEqual([]);
  await click("Add plugin");
  await review.fill("A second request");
  await click("Clear email");
  await expect(review).toHaveValue("");
});
