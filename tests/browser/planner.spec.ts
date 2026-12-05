import { expect, test, type BrowserContext } from "@playwright/test";
import { createSession } from "../../src/lib/session";

const asOf = "2026-12-15T03:00:00.000Z";
const plannerUrl = "/?view=planner";

async function signIn(context: BrowserContext, userId = 42) {
  const value = await createSession({ userId, login: `student${userId}`, accessToken: "fixture-token",
    expiresAt: Math.floor(Date.now() / 1000) + 3600 }, "browser-test-session-secret-at-least-32-characters");
  await context.addCookies([{ name: "logtime42_session", value, domain: "127.0.0.1", path: "/", httpOnly: true }]);
}

test("plans the signed-in student's remaining hours by month and weekday even after a peer search", async ({ page, context }) => {
  await signIn(context);
  await page.clock.setFixedTime(new Date(asOf));
  await page.addInitScript(() => localStorage.setItem("logtime42_timezone", "Asia/Bangkok"));
  const requests: URLSearchParams[] = [];
  let ownMinutes = 1800;
  await page.route("**/api/logtime?**", route => {
    const params = new URL(route.request().url()).searchParams;
    requests.push(params);
    const peer = params.has("login");
    const minutes = peer ? 125 : ownMinutes, month = params.get("start")!;
    // Months before the current one have no time, so nothing is carried into December.
    const months = ["2026-09", "2026-10", "2026-11", "2026-12"].filter(item => item >= month)
      .map(item => ({ month: item, minutes: item === "2026-12" ? minutes : 0, milliseconds: (item === "2026-12" ? minutes : 0) * 60000 }));
    return route.fulfill({ json: {
      user: peer ? { id: 88, login: "other-user" } : { id: 42, login: "student42" },
      startMonth: month, months,
      totalMinutes: minutes, totalMilliseconds: minutes * 60000, asOf, timeZone: params.get("timezone"), hasActiveSession: false,
    } });
  });

  await page.goto("/");
  await page.getByRole("searchbox").fill("other-user");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("2 h 05 min");
  await page.getByRole("link", { name: "Monthly planner" }).click();
  await expect(page.locator(".plan-metrics")).toContainText("70 h 00 min");
  expect(requests.at(-1)?.get("start")).toBe("2026-10");
  expect(requests.at(-1)?.has("login")).toBe(false);
  await page.getByLabel("Hours", { exact: true }).fill("80");
  await page.getByLabel("Minutes", { exact: true }).fill("30");
  await page.getByLabel("Friday", { exact: true }).uncheck();
  await page.getByLabel("Sunday", { exact: true }).check();
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByText("Plan saved.", { exact: true })).toBeVisible();
  await expect(page.locator(".plan-metrics")).toContainText("50 h 30 min");
  await expect(page.locator(".plan-week-total .duration").first()).toHaveText("15 h 33 min");
  await expect(page.locator(".plan-day").filter({ has: page.locator('time[datetime="2026-12-15"]') })).toContainText("3 h 54 min");
  await expect(page.locator(".plan-day").filter({ has: page.locator('time[datetime="2026-12-18"]') })).toContainText("Day off");
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.screenshot({ path: "test-results/design/planner-desktop.png" });

  const count = requests.length;
  await page.getByRole("button", { name: "Next month" }).click();
  await expect(page.getByLabel("Hours", { exact: true })).toHaveValue("100");
  await expect(page.locator(".plan-metrics")).toContainText("0 h 00 min");
  expect(requests).toHaveLength(count);
  await page.getByLabel("Hours", { exact: true }).fill("120");
  await page.getByLabel("Use for future months too").check();
  await page.getByRole("button", { name: "Save plan" }).click();
  await page.getByRole("button", { name: "Next month" }).click();
  await expect(page.getByLabel("Hours", { exact: true })).toHaveValue("120");
  await page.reload();
  await expect(page.locator(".plan-week-total .duration")).toHaveText(Array(4).fill("30 h 00 min"));
  expect(requests).toHaveLength(count);
  await page.getByRole("button", { name: "This month" }).click();
  await page.reload();
  await expect(page.getByLabel("Hours", { exact: true })).toHaveValue("80");
  await expect(page.getByLabel("Sunday", { exact: true })).toBeChecked();
  ownMinutes = 2100;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.locator(".plan-metrics")).toContainText("45 h 30 min");
  await page.getByRole("button", { name: "Français", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Planning mensuel" })).toBeVisible();
  await page.getByRole("radiogroup", { name: "Apparence" }).getByRole("radio", { name: "Sombre" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  for (const width of [390, 320, 768]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.getByRole("heading", { name: "Planning par semaine" })).toBeVisible();
    if (width === 390) await page.screenshot({ path: "test-results/design/planner-mobile-fr-dark.png", fullPage: true });
  }
  await signIn(context, 77);
  await page.reload();
  await expect(page.getByLabel("Heures", { exact: true })).toHaveValue("100");
  await expect(page.getByLabel("dimanche", { exact: true })).not.toBeChecked();
  // The stub still returns student42, so the planner must reject that other student's time.
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await expect(page.locator(".plan-metrics")).toHaveCount(0);
});

test("current progress failures stay visible while future plans work without a 42 request", async ({ page, context }) => {
  await signIn(context);
  await page.clock.setFixedTime(new Date(asOf));
  let attempts = 0;
  await page.route("**/api/logtime?**", route => {
    attempts++;
    return attempts === 1 ? route.fulfill({ status: 503, json: { code: "history" } }) :
      route.fulfill({ status: 401, json: { code: "expired" } });
  });
  await page.goto(plannerUrl);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Could not fetch the complete history");
  await expect(page.locator(".plan-metrics")).toHaveCount(0);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("link", { name: "Sign in with 42 again" })).toHaveAttribute("href", "/api/auth/login?view=planner");
  await page.getByRole("button", { name: "Next month" }).click();
  for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]) await page.getByLabel(day, { exact: true }).uncheck();
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByText(/left unscheduled/)).toContainText("100 h 00 min");
  expect(attempts).toBe(2);
});

test("keeps per-month edits usable for the visit when browser storage cannot save them", async ({ page, context }) => {
  await signIn(context);
  await page.clock.setFixedTime(new Date(asOf));
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (this === localStorage && key.startsWith("logtime42_planner_")) throw new DOMException("Full", "QuotaExceededError");
      return set.call(this, key, value);
    };
  });
  await page.goto(plannerUrl);
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByLabel("Hours", { exact: true }).fill("92");
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByText(/Browser storage is unavailable/)).toBeVisible();
  await expect(page.locator(".plan-metrics")).toContainText("92 h 00 min");
  await page.getByRole("button", { name: "Next month" }).click();
  await page.getByLabel("Hours", { exact: true }).fill("87");
  await page.getByRole("button", { name: "Save plan" }).click();
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(page.getByLabel("Hours", { exact: true })).toHaveValue("92");
  await page.reload();
  await expect(page.getByLabel("Hours", { exact: true })).toHaveValue("100");
});
