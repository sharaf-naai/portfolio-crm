import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import test from "node:test";
import { chromium } from "playwright";

const origin = "http://127.0.0.1:3000";
test("Sample workspace works without authentication or a database", async () => {
  const browser = await chromium.launch({
    channel: existsSync("/Applications/Google Chrome.app")
      ? "chrome"
      : undefined,
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    const requests = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (req) => {
      if (new URL(req.url()).pathname.startsWith("/api/"))
        requests.push(req.url());
    });
    page.setDefaultTimeout(12000);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.goto(origin);
    await page.waitForURL(origin + "/dashboard");
    await page.getByText("Sales pipeline", { exact: true }).waitFor();
    assert.equal(
      await page.locator("html").getAttribute("data-preview"),
      "true",
    );
    mkdirSync("test-results", { recursive: true });
    await page.screenshot({ path: "test-results/sample-dashboard.png" });
    for (const path of [
      "login",
      "join",
      "reports",
      "calendar",
      "tasks",
      "settings",
      "clients",
      "leads",
    ]) {
      await page.goto(origin + "/" + path);
      if (["login", "join"].includes(path))
        await page.waitForURL(origin + "/dashboard");
      await page.locator("h1").first().waitFor();
      await page.locator(".skeleton").first().waitFor({ state: "hidden" });
      assert.equal(
        await page.locator("main").getByRole("alert").count(),
        0,
        path,
      );
    }
    await click("New lead");
    for (const [name, value] of Object.entries({
      Company: "Demo conversion",
      Service: "Branding",
      Source: "Website",
      "Value (USD)": "1200",
    }))
      await page.getByLabel(name, { exact: true }).fill(value);
    await click("Create lead");
    for (const action of ["Qualify", "Send to proposal", "Convert to client"]) {
      await click(action);
      await click("Confirm");
    }
    await page.waitForURL(/\/clients\//);
    await page.reload();
    await page
      .getByRole("heading", { name: "Demo conversion", exact: true })
      .waitFor();
    await page.goto(origin + "/tasks");
    const task = page
      .locator(".data-row")
      .filter({ hasText: "Approve the moodboard" });
    await task.getByRole("button", { name: "Complete", exact: true }).click();
    await task.getByRole("button", { name: "Reopen", exact: true }).waitFor();
    await page.reload();
    await task.getByRole("button", { name: "Reopen", exact: true }).waitFor();
    await page.goto(origin + "/calendar");
    await click("Upcoming");
    await click("+ New meeting");
    await page.getByLabel("Title", { exact: true }).fill("Sample review");
    await page.getByLabel("Start (Africa/Casablanca)").fill("2036-02-10T14:30");
    await click("Create meeting");
    const meeting = page
      .locator(".data-row")
      .filter({ hasText: "Sample review" });
    await meeting.getByRole("button", { name: "Cancel", exact: true }).click();
    await click("Cancel meeting");
    await meeting.waitFor({ state: "hidden" });
    await page.goto(origin + "/dashboard");
    await page.getByText("Demo conversion", { exact: true }).waitFor();
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    assert.equal((await page.request.get(origin + "/api/me")).status(), 503);
  } finally {
    await browser.close();
  }
});
