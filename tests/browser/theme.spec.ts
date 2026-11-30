import { expect, test } from "@playwright/test";
import { createSession } from "../../src/lib/session";

const darkCanvas = "rgb(17, 23, 19)";
const lightCanvas = "rgb(246, 247, 243)";

test("follows system appearance and remembers an explicit override across reloads and languages", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const appearance = page.getByRole("combobox", { name: "Appearance", exact: true });
  await expect(appearance).toHaveValue("system");
  await expect(page.locator("body")).toHaveCSS("background-color", darkCanvas);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("body")).toHaveCSS("background-color", lightCanvas);
  await page.emulateMedia({ colorScheme: "dark" });
  await appearance.selectOption("light");
  await expect(page.locator("body")).toHaveCSS("background-color", lightCanvas);
  await page.reload();
  await expect(appearance).toHaveValue("light");
  await expect(page.locator("body")).toHaveCSS("background-color", lightCanvas);
  await appearance.selectOption("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("body")).toHaveCSS("background-color", darkCanvas);
  await page.getByRole("button", { name: "Français", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Apparence", exact: true })).toHaveValue("dark");
  await expect(page.locator("body")).toHaveCSS("background-color", darkCanvas);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await page.getByRole("combobox", { name: "Apparence", exact: true }).selectOption("system");
  await expect(page.locator("body")).toHaveCSS("background-color", lightCanvas);
  expect((await context.cookies()).find(cookie => cookie.name === "logtime42_theme")?.value).toBe("system");
  expect(errors).toEqual([]);
});

test("changes a report's appearance without reloading its data and retains dark mode after logout", async ({ page, context }) => {
  const session = await createSession({ userId: 42, login: "testuser", accessToken: "fake-browser-token",
    expiresAt: Math.floor(Date.now() / 1000) + 3600 }, "browser-test-session-secret-at-least-32-characters");
  await context.addCookies([{ name: "logtime42_session", value: session, domain: "127.0.0.1", path: "/", httpOnly: true, sameSite: "Lax" }]);
  await page.addInitScript(() => localStorage.setItem("logtime42_start_month", "2026-09"));
  let requests = 0;
  await page.route("**/api/logtime?**", route => {
    requests++;
    return route.fulfill({ json: {
      user: { id: 42, login: "testuser" }, startMonth: "2026-09", totalMinutes: 23453, totalMilliseconds: 1407180000,
      months: [{ month: "2026-09", minutes: 7842, milliseconds: 470520000 }, { month: "2026-10", minutes: 9457, milliseconds: 567420000 }, { month: "2026-11", minutes: 6154, milliseconds: 369240000 }],
      timeZone: new URL(route.request().url()).searchParams.get("timezone"), asOf: "2026-11-30T12:00:00.000Z", hasActiveSession: true,
    } });
  });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.locator(".total-duration")).toContainText("390 h 53 min");
  const requestCount = requests;
  await page.getByRole("combobox", { name: "Appearance", exact: true }).selectOption("dark");
  await expect(page.locator("body")).toHaveCSS("background-color", darkCanvas);
  await expect(page.getByLabel("Starting month", { exact: true })).toHaveValue("09");
  await page.getByRole("button", { name: "October 2026: 157 h 37 min", exact: true }).hover();
  await expect(page.getByRole("tooltip")).toContainText("157 h 37 min");
  await expect(page.getByRole("tooltip")).toHaveCSS("color", "rgb(28, 48, 35)");
  await expect(page.getByRole("tooltip")).toHaveCSS("background-color", "rgb(220, 235, 224)");
  await page.screenshot({ path: "test-results/design/theme-dark-desktop.png", fullPage: true });
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("combobox", { name: "Appearance", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/design/theme-dark-mobile.png", fullPage: true });
  await page.getByRole("combobox", { name: "Appearance", exact: true }).selectOption("light");
  await expect(page.locator("body")).toHaveCSS("background-color", lightCanvas);
  await page.getByRole("combobox", { name: "Appearance", exact: true }).selectOption("dark");
  await expect(page.locator(".total-duration")).toContainText("390 h 53 min");
  expect(requests).toBe(requestCount);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("link", { name: "Sign in with 42" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Appearance", exact: true })).toHaveValue("dark");
  await expect(page.locator("body")).toHaveCSS("background-color", darkCanvas);
});

test("applies a saved theme in server-rendered HTML even without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: "light" });
  try {
    await context.addCookies([{ name: "logtime42_theme", value: "dark", domain: "127.0.0.1", path: "/", sameSite: "Lax" }]);
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:3100/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.locator("body")).toHaveCSS("background-color", darkCanvas);
    await expect(page.getByRole("combobox", { name: "Appearance", exact: true })).toHaveValue("dark");
    await context.addCookies([{ name: "logtime42_theme", value: "invalid", domain: "127.0.0.1", path: "/", sameSite: "Lax" }]);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "system");
    await expect(page.locator("body")).toHaveCSS("background-color", lightCanvas);
  } finally {
    await context.close();
  }
});
