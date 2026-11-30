import { expect, test } from "@playwright/test";
import { createSession } from "../../src/lib/session";

test("defaults to English and remembers the language when reloading and starting OAuth", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: "Your hours. Month by month." })).toBeVisible();
  await page.getByRole("button", { name: "Français", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tes heures. Mois par mois." })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await page.reload();
  const link = page.getByRole("link", { name: "Se connecter avec 42" });
  await expect(link).toBeVisible();
  const response = await page.request.get("/api/auth/login", { maxRedirects: 0 });
  const target = new URL(response.headers().location);
  expect(target.origin).toBe("https://api.intra.42.fr");
  expect(target.searchParams.get("state")).toBeTruthy();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/login-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(page.getByRole("link", { name: "Sign in with 42" })).toBeVisible();
  await page.screenshot({ path: "test-results/login-mobile-en.png", fullPage: true });
  await page.goto("/?error=oauth_expired");
  await expect(page.locator(".login-panel").getByRole("alert")).toContainText("expired");
  await page.getByRole("button", { name: "Français", exact: true }).click();
  await expect(page.locator(".login-panel").getByRole("alert")).toContainText("expiré");
});

test("shows monthly minutes on mobile and logs out through the actual browser form", async ({ page, context }) => {
  const session = await createSession({ userId: 42, login: "testuser", accessToken: "fake-browser-token",
    expiresAt: Math.floor(Date.now() / 1000) + 3600 }, "browser-test-session-secret-at-least-32-characters");
  await context.addCookies([{ name: "logtime42_session", value: session, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
  await page.route("**/api/logtime?**", route => route.fulfill({ json: {
    user: { id: 42, login: "testuser" },
    startMonth: "2026-09", totalMinutes: 23453, totalMilliseconds: 1407180000,
    months: [{ month: "2026-09", minutes: 7842, milliseconds: 470520000 }, { month: "2026-10", minutes: 9457, milliseconds: 567420000 }, { month: "2026-11", minutes: 6154, milliseconds: 369240000 }],
    timeZone: new URL(route.request().url()).searchParams.get("timezone"), asOf: "2026-11-30T12:00:00.000Z", hasActiveSession: true,
  } }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your logtime" })).toBeVisible();
  await expect(page.getByRole("row", { name: /September 2026/ })).toContainText("130 h 42 min");
  await page.screenshot({ path: "test-results/dashboard-mobile-en.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.screenshot({ path: "test-results/design/version-c-desktop-en.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Calculation time zone").selectOption("Asia/Bangkok");
  await page.getByRole("button", { name: "Français", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ton logtime" })).toBeVisible();
  await expect(page.getByRole("row", { name: /septembre 2026/ })).toContainText("130 h 42 min");
  await expect(page.getByRole("row", { name: /octobre 2026/ })).toContainText("157 h 37 min");
  await page.getByLabel("Fuseau du calcul").selectOption("Asia/Bangkok");
  await expect(page.getByRole("row", { name: /novembre 2026/ })).toContainText("102 h 34 min");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/dashboard-mobile.png", fullPage: true });
  await page.unroute("**/api/logtime?**");
  let errorRequests = 0;
  await page.route("**/api/logtime?**", route => {
    errorRequests++;
    return route.fulfill({ status: 429, json: { code: "rate_limit", error: "The 42 API request limit has been reached." } });
  });
  await page.getByRole("button", { name: "Actualiser", exact: true }).click();
  await expect(page.locator(".dashboard").getByRole("alert")).toContainText("limite de requêtes");
  await page.getByRole("button", { name: "English", exact: true }).click();
  await expect(page.locator(".dashboard").getByRole("alert")).toContainText("request limit");
  expect(errorRequests).toBe(1);
  await page.getByRole("button", { name: "Français", exact: true }).click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("link", { name: "Se connecter avec 42" })).toBeVisible();
  expect((await context.cookies()).some(cookie => cookie.name === "logtime42_session")).toBe(false);
  await page.reload();
  await expect(page.getByRole("link", { name: "Se connecter avec 42" })).toBeVisible();
});

test("chooses and remembers a month and year, showing the new total in both languages", async ({ page, context }) => {
  const session = await createSession({ userId: 42, login: "testuser", accessToken: "fake-browser-token",
    expiresAt: Math.floor(Date.now() / 1000) + 3600 }, "browser-test-session-secret-at-least-32-characters");
  await context.addCookies([{ name: "logtime42_session", value: session, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
  const requestedStarts: string[] = [];
  await page.route("**/api/logtime?**", route => {
    const url = new URL(route.request().url());
    const startMonth = url.searchParams.get("start") ?? "2026-09";
    requestedStarts.push(startMonth);
    const minutes = startMonth === "2026-09" ? 0 : 125;
    return route.fulfill({ json: {
      user: { id: 42, login: "testuser" },
      startMonth, totalMinutes: minutes, totalMilliseconds: minutes * 60000,
      months: [{ month: startMonth, minutes, milliseconds: minutes * 60000 }],
      timeZone: url.searchParams.get("timezone"), asOf: "2026-11-30T12:00:00.000Z", hasActiveSession: false,
    } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("0 h 00 min");
  await page.getByLabel("Starting month", { exact: true }).selectOption("07");
  await page.getByLabel("Starting year", { exact: true }).selectOption("2025");
  await expect(page.getByRole("row", { name: /July 2025/ })).toContainText("2 h 05 min");
  expect(requestedStarts).toContain("2025-07");
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("2 h 05 min");
  await page.reload();
  await expect(page.getByLabel("Starting month", { exact: true })).toHaveValue("07");
  await expect(page.getByLabel("Starting year", { exact: true })).toHaveValue("2025");
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("2 h 05 min");
  await page.screenshot({ path: "test-results/period-mobile-en.png", fullPage: true });
  await page.getByRole("button", { name: "Français", exact: true }).click();
  await expect(page.getByLabel("Mois de départ", { exact: true })).toHaveValue("07");
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("juillet 2025");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/period-mobile-fr.png", fullPage: true });
});

test("searches only on submit, identifies results, handles missing users and returns to own logtime", async ({ page, context }) => {
  const session = await createSession({ userId: 42, login: "testuser", accessToken: "fake-browser-token",
    expiresAt: Math.floor(Date.now() / 1000) + 3600 }, "browser-test-session-secret-at-least-32-characters");
  await context.addCookies([{ name: "logtime42_session", value: session, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
  const requests: URL[] = [];
  const slow = { seen: false, release: async () => {} };
  await page.route("**/api/logtime?**", route => {
    const url = new URL(route.request().url());
    requests.push(url);
    const login = url.searchParams.get("login") || "testuser";
    if (login === "missing") return route.fulfill({ status: 404, json: { code: "user_not_found", error: "Not found" } });
    const minutes = login === "testuser" ? 60 : 125;
    const startMonth = url.searchParams.get("start")!;
    const json = {
      user: { id: login === "testuser" ? 42 : 88, login }, startMonth,
      totalMinutes: minutes, totalMilliseconds: minutes * 60000,
      months: [{ month: startMonth, minutes, milliseconds: minutes * 60000 }],
      timeZone: url.searchParams.get("timezone"), asOf: "2026-11-30T12:00:00.000Z", hasActiveSession: false,
    };
    if (login === "slow-user") return new Promise<void>(resolve => {
      slow.seen = true;
      slow.release = async () => {
        try { await route.fulfill({ json }); } catch { /* The browser may have cancelled this request. */ }
        finally { resolve(); }
      };
    });
    return route.fulfill({ json });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("1 h 00 min");
  await page.getByLabel("Starting month", { exact: true }).selectOption("07");
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("July 2026");
  const count = requests.length;
  await page.getByLabel("Search by 42 login", { exact: true }).fill(" @Other-User ");
  expect(requests.length).toBe(count);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("2 h 05 min");
  await expect(page.locator(".dashboard-heading .account")).toHaveText("@other-user");
  expect(requests.at(-1)?.searchParams.get("login")).toBe("other-user");
  expect(requests.at(-1)?.searchParams.get("start")).toBe("2026-07");
  await expect(page.getByText("Signed in as @testuser")).toBeVisible();
  await page.screenshot({ path: "test-results/search-mobile-en.png", fullPage: true });
  await page.getByRole("button", { name: "Français", exact: true }).click();
  await page.getByLabel("Rechercher un login 42", { exact: true }).fill("missing");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(page.locator(".dashboard").getByRole("alert")).toContainText("Aucun utilisateur");
  await expect(page.getByRole("region", { name: "Total", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Mon logtime", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ton logtime", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("1 h 00 min");
  expect(requests.at(-1)?.searchParams.has("login")).toBe(false);
  await expect(page.getByLabel("Mois de départ", { exact: true })).toHaveValue("07");
  await page.getByLabel("Rechercher un login 42", { exact: true }).fill("slow-user");
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect.poll(() => slow.seen).toBe(true);
  await expect(page.getByRole("region", { name: "Total", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Mon logtime", exact: true }).click();
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("1 h 00 min");
  await slow.release();
  await expect(page.locator(".dashboard-heading .account")).toHaveText("@testuser");
  await expect(page.getByRole("region", { name: "Total", exact: true })).toContainText("1 h 00 min");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
