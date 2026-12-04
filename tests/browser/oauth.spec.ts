import { expect, test, type Page } from "@playwright/test";

async function authorizeAtFixture(page: Page) {
  // Run the real login handler and preserve its Set-Cookie. Replace only the trip
  // through the external consent page with the provider's authorized return URL.
  // Playwright routes the first request of a redirect chain, so intercept login.
  await page.route(/\/api\/auth\/login(?:\?|$)/, async route => {
    const response = await route.fetch({ maxRedirects: 0 });
    const authorization = new URL(response.headers().location);
    expect(authorization.origin).toBe("https://api.intra.42.fr");
    const callback = new URL(authorization.searchParams.get("redirect_uri")!);
    callback.searchParams.set("state", authorization.searchParams.get("state")!);
    callback.searchParams.set("code", "fixture-expiring-code");
    return route.fulfill({ response, headers: { ...response.headers(), location: callback.toString() } });
  });
}

test("reconnects through the real callback with a nearly expired provider token", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await authorizeAtFixture(page);
  await page.goto("/");
  await page.getByRole("radiogroup", { name: "Appearance", exact: true }).getByRole("radio", { name: "Dark", exact: true }).check();
  await page.getByRole("link", { name: "Sign in with 42", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your logtime", exact: true })).toBeVisible();
  await expect(page.locator(".total-duration")).toContainText("0 h 00 min");
  const session = (await context.cookies()).find(cookie => cookie.name === "logtime42_session");
  expect(session?.httpOnly).toBe(true);
  expect(session!.expires - Date.now() / 1000).toBeGreaterThan(7000);
  expect((await context.cookies()).some(cookie => cookie.name === "logtime42_state")).toBe(false);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your logtime", exact: true })).toBeVisible();
  await expect(page.locator(".total-duration")).toContainText("0 h 00 min");
  await expect(page.getByRole("radiogroup", { name: "Appearance", exact: true }).getByRole("radio", { name: "Dark", exact: true })).toBeChecked();
  expect(errors).toEqual([]);
});

test("a signed-out planner link returns to the personal schedule after 42 sign-in", async ({ page }) => {
  await authorizeAtFixture(page);
  await page.goto("/?view=planner");
  await expect(page.getByRole("button", { name: "Save plan" })).toHaveCount(0);
  await page.getByRole("link", { name: "Sign in with 42", exact: true }).click();
  await expect(page).toHaveURL(/\?view=planner$/);
  await expect(page.getByRole("heading", { name: "Weekly schedule" })).toBeVisible();
  await expect(page.locator(".plan-metrics")).toContainText("100 h 00 min");
});
