import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { existsSync, mkdirSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const origin = process.env.BETTER_AUTH_URL;
assert.equal(origin, "http://127.0.0.1:3157");
mkdirSync("test-results", { recursive: true });

test("Chrome agency workflow, mobile navigation and persistence", async () => {
  const browser = await chromium.launch({
    channel: existsSync("/Applications/Google Chrome.app")
      ? "chrome"
      : undefined,
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(page.url() + " " + e.message));
  page.setDefaultTimeout(6000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const fill = (name, value) =>
    page.getByLabel(name, { exact: true }).fill(value);
  const visit = async (path) => {
    await page.goto(origin + path);
    await page.locator("h1").first().waitFor();
  };
  const check = async (name, width) => {
    await page.setViewportSize({ width, height: 920 });
    if (name !== "examples")
      await page.locator(".skeleton").first().waitFor({ state: "hidden" });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " overflows at " + width,
    );
    await page.screenshot({
      path: "test-results/" + name + "-" + width + ".png",
      fullPage: width === 390,
    });
  };
  try {
    await visit("/examples");
    await click("Preview dialog");
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(
      await button("Preview dialog").evaluate(
        (b) => b === document.activeElement,
      ),
      true,
    );
    for (const width of [1440, 1024, 390]) await check("examples", width);
    await page.goto(origin + "/login");
    await check("login", 390);
    // Respect Better Auth's 3 requests per 10 seconds after the API tests.
    await delay(10500);
    await fill("Work email", "admin@studio.test");
    await fill("Password", "bad-password");
    await click("Sign in");
    await page.getByRole("alert").waitFor();
    await fill("Password", process.env.DEMO_PASSWORD);
    await click("Sign in");
    await page.waitForURL(origin + "/dashboard");
    await page.getByText("Sales pipeline", { exact: true }).waitFor();
    await click("Open navigation");
    await page.keyboard.press("Escape");
    for (const width of [390, 1024, 1440]) await check("dashboard", width);
    for (const path of [
      "reports",
      "leads",
      "clients",
      "settings",
      "tasks",
      "calendar",
    ]) {
      await visit("/" + path);
      for (const width of [1440, 1024, 390]) await check(path, width);
    }
    await visit("/leads");
    await click("New lead");
    for (const [name, value] of Object.entries({
      Company: "Moss Field",
      Service: "Art direction",
      Source: "Referral",
      "Value (USD)": "567.89",
    }))
      await fill(name, value);
    await click("Create lead");
    for (const action of ["Qualify", "Send to proposal", "Convert to client"]) {
      await click(action);
      await click("Confirm");
    }
    await page.waitForURL(/\/clients\//);
    await page.reload();
    await page
      .getByRole("heading", { name: "Moss Field", exact: true })
      .waitFor();
    await check("converted", 390);
    await visit("/tasks");
    await click("+ New task");
    await fill("Title", "Prepare final assets");
    await click("Create task");
    const row = (title) => page.locator(".data-row").filter({ hasText: title });
    const task = row("Prepare final assets");
    await task.getByRole("button", { name: "Complete", exact: true }).click();
    await task.getByRole("button", { name: "Reopen", exact: true }).click();
    await page.reload();
    await task.getByRole("button", { name: "Complete", exact: true }).waitFor();
    await visit("/calendar");
    await click("Upcoming");
    await click("+ New meeting");
    await fill("Title", "Moss Field handoff");
    await fill("Start (Africa/Casablanca)", "2036-02-10T14:30");
    await click("Create meeting");
    const appointment = row("Moss Field handoff");
    await appointment
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await click("Cancel meeting");
    await appointment.waitFor({ state: "hidden" });
    await click("Search");
    await fill("Search workspace", "Moss Field handoff");
    await page
      .getByRole("link", { name: "Moss Field handoff", exact: true })
      .click();
    await appointment.getByText("Cancelled", { exact: true }).waitFor();
    await visit("/settings");
    await click("Manage employee@studio.test");
    await page.getByRole("checkbox", { name: "Reports", exact: true }).check();
    page.once("dialog", (dialog) => dialog.accept());
    await click("Save access");
    await page.getByText("Changes saved", { exact: false }).first().waitFor();
    await click("Profile");
    await click("Sign out");
    await page.waitForURL(origin + "/login");
    await fill("Work email", "employee@studio.test");
    await fill("Password", process.env.DEMO_PASSWORD);
    await click("Sign in");
    await page.waitForURL(origin + "/dashboard");
    await page.goto(origin + "/settings");
    await page.getByText("Access denied", { exact: true }).waitFor();
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log((await page.locator("body").innerText()).slice(0, 650));
    await page.screenshot({ path: "test-results/failure.png", fullPage: true });
    throw e;
  } finally {
    await browser.close();
  }
});
