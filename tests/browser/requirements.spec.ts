import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { createSession } from "../../src/lib/session";

const asOf = "2026-12-15T03:00:00.000Z";
const ownHours: Record<string, number> = { "2026-09": 150, "2026-10": 130, "2026-11": 80, "2026-12": 40 };

async function signIn(context: BrowserContext) {
  const value = await createSession({ userId: 42, login: "student42", accessToken: "fixture-token",
    expiresAt: Math.floor(Date.now() / 1000) + 3600 }, "browser-test-session-secret-at-least-32-characters");
  await context.addCookies([{ name: "logtime42_session", value, domain: "127.0.0.1", path: "/", httpOnly: true }]);
}

async function mockLogtime(page: Page, startMonth: string) {
  await page.clock.setFixedTime(new Date(asOf));
  await page.addInitScript(start => {
    localStorage.setItem("logtime42_timezone", "Asia/Bangkok");
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("logtime42_start_month", start);
      sessionStorage.setItem("seeded", "1");
    }
  }, startMonth);
  const requests: URLSearchParams[] = [];
  await page.route("**/api/logtime?**", route => {
    const params = new URL(route.request().url()).searchParams;
    requests.push(params);
    const peer = params.has("login"), start = params.get("start")!;
    const months = Object.keys(ownHours).filter(month => month >= start).map(month => {
      const minutes = (peer ? 5 : ownHours[month]) * 60;
      return { month, minutes, milliseconds: minutes * 60_000 };
    });
    const totalMinutes = months.reduce((sum, month) => sum + month.minutes, 0);
    return route.fulfill({ json: {
      user: peer ? { id: 88, login: "other-user" } : { id: 42, login: "student42" },
      startMonth: start, months, totalMinutes, totalMilliseconds: totalMinutes * 60_000, asOf,
      timeZone: params.get("timezone"), hasActiveSession: false,
    } });
  });
  return requests;
}

test("own logtime is fetched from October 2026 but shown from the chosen month", async ({ page, context }) => {
  await signIn(context);
  const requests = await mockLogtime(page, "2026-12");
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("40 h 00 min");
  await expect(page.locator(".month-scroll tbody tr")).toHaveCount(1);
  expect(requests.at(-1)?.get("start")).toBe("2026-10");
  expect(requests.at(-1)?.has("login")).toBe(false);

  await page.getByRole("searchbox").fill("other-user");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("5 h 00 min");
  expect(requests.at(-1)?.get("start")).toBe("2026-12");
  expect(requests.at(-1)?.get("login")).toBe("other-user");
});
