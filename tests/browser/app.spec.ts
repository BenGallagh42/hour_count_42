import { expect, test } from "@playwright/test";
import { createSession } from "../../src/lib/session";

test("shows the login screen and redirects to 42 with OAuth state", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tes heures. Mois par mois." })).toBeVisible();
  const link = page.getByRole("link", { name: "Se connecter avec 42" });
  await expect(link).toBeVisible();
  const response = await page.request.get("/api/auth/login", { maxRedirects: 0 });
  const target = new URL(response.headers().location);
  expect(target.origin).toBe("https://api.intra.42.fr");
  expect(target.searchParams.get("state")).toBeTruthy();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/login-mobile.png", fullPage: true });
});

test("shows monthly minutes on mobile and logs out through the actual browser form", async ({ page, context }) => {
  const session = await createSession({ userId: 42, login: "testuser", accessToken: "fake-browser-token",
    expiresAt: Math.floor(Date.now() / 1000) + 3600 }, "browser-test-session-secret-at-least-32-characters");
  await context.addCookies([{ name: "logtime42_session", value: session, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
  await page.route("**/api/logtime?**", route => route.fulfill({ json: {
    months: [{ month: "2026-09", minutes: 7842, milliseconds: 470520000 }, { month: "2026-10", minutes: 9457, milliseconds: 567420000 }, { month: "2026-11", minutes: 6154, milliseconds: 369240000 }],
    timeZone: "Asia/Bangkok", asOf: "2026-11-30T12:00:00.000Z", hasActiveSession: true,
  } }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ton logtime" })).toBeVisible();
  await expect(page.getByRole("row", { name: /septembre 2026/ })).toContainText("130 h 42 min");
  await expect(page.getByRole("row", { name: /octobre 2026/ })).toContainText("157 h 37 min");
  await page.getByLabel("Fuseau du calcul").selectOption("Asia/Bangkok");
  await expect(page.getByRole("row", { name: /novembre 2026/ })).toContainText("102 h 34 min");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/dashboard-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("link", { name: "Se connecter avec 42" })).toBeVisible();
  expect((await context.cookies()).some(cookie => cookie.name === "logtime42_session")).toBe(false);
});
