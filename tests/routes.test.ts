import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { GET as login } from "../src/app/api/auth/login/route";
import { GET as callback } from "../src/app/api/auth/callback/route";
import { POST as logout } from "../src/app/api/auth/logout/route";
import { GET as logtime } from "../src/app/api/logtime/route";
import { SESSION_COOKIE, STATE_COOKIE } from "../src/lib/config";
import { createSession, readSession } from "../src/lib/session";

process.env.APP_URL = "https://logtime.example.com";
process.env.FORTY_TWO_CLIENT_ID = "test-client-id";
process.env.FORTY_TWO_CLIENT_SECRET = "test-client-secret";
process.env.SESSION_SECRET = "route-test-secret-of-more-than-32-characters";

test("login uses a fixed callback and stores a secure HttpOnly OAuth state", async () => {
  const response = await login();
  const url = new URL(response.headers.get("location")!);
  assert.equal(url.origin, "https://api.intra.42.fr");
  assert.equal(url.searchParams.get("redirect_uri"), "https://logtime.example.com/api/auth/callback");
  assert.equal(url.searchParams.get("scope"), "public");
  assert.equal(url.searchParams.get("state"), response.cookies.get(STATE_COOKIE)?.value);
  assert.match(response.headers.get("set-cookie")!, /HttpOnly/);
  assert.match(response.headers.get("set-cookie")!, /Secure/);
});

test("callback rejects mismatched state before exchanging an authorization code", async () => {
  const response = await callback(new NextRequest("https://logtime.example.com/api/auth/callback?state=wrong&code=anything", {
    headers: { cookie: `${STATE_COOKIE}=expected` },
  }));
  assert.match(response.headers.get("location")!, /error=state/);
  assert.equal(response.cookies.get(SESSION_COOKIE), undefined);
});

test("real route handlers complete OAuth, default to the signed-in user, and keep tokens private", async () => {
  const originalFetch = global.fetch;
  let requestedUser = "";
  global.fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === "/oauth/token") {
      const body = new URLSearchParams(String(init?.body));
      assert.equal(body.get("code"), "test-code");
      assert.equal(body.get("client_secret"), "test-client-secret");
      return Response.json({ access_token: "secret-user-token", expires_in: 7200 });
    }
    if (url.pathname === "/v2/me") return Response.json({ id: 42, login: "testuser" });
    requestedUser = url.pathname;
    return Response.json(url.searchParams.has("filter[active]") ? [] : [
      { id: 1, begin_at: "2026-09-01T10:00:00Z", end_at: "2026-09-01T11:30:30Z" },
    ]);
  };
  try {
    const response = await callback(new NextRequest("https://logtime.example.com/api/auth/callback?state=expected&code=test-code", {
      headers: { cookie: `${STATE_COOKIE}=expected` },
    }));
    const cookie = response.cookies.get(SESSION_COOKIE)!.value;
    assert.equal((await readSession(cookie, process.env.SESSION_SECRET!))?.userId, 42);
    const totals = await logtime(new NextRequest("https://logtime.example.com/api/logtime?timezone=UTC&userId=999", {
      headers: { cookie: `${SESSION_COOKIE}=${cookie}` },
    }));
    assert.equal(totals.status, 200);
    assert.equal(requestedUser, "/v2/users/42/locations");
    assert.match(totals.headers.get("cache-control")!, /no-store/);
    const body = await totals.text();
    assert.equal(body.includes("secret-user-token"), false);
    assert.equal(JSON.parse(body).months[0].minutes, 90);
    assert.deepEqual(JSON.parse(body).user, { id: 42, login: "testuser" });
  } finally { global.fetch = originalFetch; }
});

test("reconnecting with a nearly expired 42 token creates a usable renewed session", async () => {
  const originalFetch = global.fetch;
  const tokenGrants: string[] = [];
  let profileAuthorization: string | null = null;
  global.fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === "/oauth/token") {
      const body = new URLSearchParams(String(init?.body));
      const grant = body.get("grant_type")!;
      tokenGrants.push(grant);
      if (grant === "authorization_code") return Response.json({
        access_token: "nearly-expired-token", token_type: "bearer", expires_in: 20,
        refresh_token: "private-renewal-token", scope: "public", created_at: Math.floor(Date.now() / 1000) - 7180,
      });
      assert.equal(grant, "refresh_token");
      assert.equal(body.get("refresh_token"), "private-renewal-token");
      assert.equal(body.get("client_secret"), "test-client-secret");
      return Response.json({ access_token: "renewed-private-token", token_type: "bearer", expires_in: 7200,
        refresh_token: "rotated-private-renewal-token", scope: "public", created_at: Math.floor(Date.now() / 1000) });
    }
    profileAuthorization = new Headers(init?.headers).get("authorization");
    return Response.json({ id: 42, login: "testuser" });
  };
  try {
    const response = await callback(new NextRequest("https://logtime.example.com/api/auth/callback?state=expected&code=test-code", {
      headers: { cookie: `${STATE_COOKIE}=expected` },
    }));
    const stored = response.cookies.get(SESSION_COOKIE);
    assert.ok(stored?.value, "a successful reconnection must set a session cookie");
    const session = await readSession(stored.value, process.env.SESSION_SECRET!);
    assert.ok(session, "the session must still be valid when the browser returns home");
    assert.equal(session.accessToken, "renewed-private-token");
    assert.equal(profileAuthorization, "Bearer renewed-private-token");
    assert.ok(stored.maxAge! > 7000);
    assert.equal(response.headers.get("location"), "https://logtime.example.com/");
    assert.deepEqual(tokenGrants, ["authorization_code", "refresh_token"]);
    assert.equal(stored.value.includes("private-renewal-token"), false);
  } finally { global.fetch = originalFetch; }
});

for (const scenario of ["missing_refresh", "rejected_refresh", "expiring_refresh"] as const) {
  test(`shows a recoverable error instead of a silent login loop for ${scenario}`, async t => {
    const logs: unknown[][] = [];
    t.mock.method(console, "error", (...args: unknown[]) => { logs.push(args); });
    let requests = 0;
    t.mock.method(global, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      requests++;
      assert.ok(requests <= 2, "refresh must not retry indefinitely");
      assert.equal(new URL(String(input)).pathname, "/oauth/token");
      const grant = new URLSearchParams(String(init?.body)).get("grant_type");
      if (grant === "refresh_token" && scenario === "rejected_refresh") {
        return Response.json({ error: "invalid_grant", error_description: "private-provider-message" }, { status: 401 });
      }
      return Response.json({ access_token: "private-expiring-token", expires_in: 20,
        ...(scenario === "missing_refresh" ? {} : { refresh_token: "private-refresh-token" }) });
    });
    const response = await callback(new NextRequest("https://logtime.example.com/api/auth/callback?state=expected&code=private-code", {
      headers: { cookie: `${STATE_COOKIE}=expected` },
    }));
    assert.equal(new URL(response.headers.get("location")!).searchParams.get("error"), "oauth_expired");
    assert.equal(response.cookies.get(SESSION_COOKIE), undefined);
    assert.equal(requests, scenario === "missing_refresh" ? 1 : 2);
    for (const secret of ["private-expiring-token", "private-refresh-token", "private-provider-message", "private-code"]) {
      assert.equal(JSON.stringify(logs).includes(secret), false);
    }
  });
}

test("does not issue a dead cookie when the access token expires while loading the profile", async t => {
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  t.mock.method(console, "error", () => {});
  t.mock.method(global, "fetch", async (input: RequestInfo | URL) => {
    if (String(input).endsWith("/oauth/token")) return Response.json({ access_token: "private-token", expires_in: 7200 });
    now += 7200_000;
    return Response.json({ id: 42, login: "testuser" });
  });
  const response = await callback(new NextRequest("https://logtime.example.com/api/auth/callback?state=expected&code=test-code", {
    headers: { cookie: `${STATE_COOKIE}=expected` },
  }));
  assert.equal(new URL(response.headers.get("location")!).searchParams.get("error"), "oauth_expired");
  assert.equal(response.cookies.get(SESSION_COOKIE), undefined);
});

test("logtime requires authentication and validates the timezone", async () => {
  const unauthorized = await logtime(new NextRequest("https://logtime.example.com/api/logtime?timezone=UTC"));
  assert.equal(unauthorized.status, 401);
  assert.equal((await unauthorized.json()).code, "expired");
  const cookie = await createSession({ userId: 42, login: "testuser", accessToken: "token", expiresAt: Math.floor(Date.now() / 1000) + 1000 }, process.env.SESSION_SECRET!);
  const invalidZone = await logtime(new NextRequest("https://logtime.example.com/api/logtime?timezone=invalid", {
    headers: { cookie: `${SESSION_COOKIE}=${cookie}` },
  }));
  assert.equal(invalidZone.status, 400);
  assert.equal((await invalidZone.json()).code, "timezone");
});

test("passes the selected month boundary to 42 and rejects invalid periods before fetching", async () => {
  const cookie = await createSession({ userId: 42, login: "testuser", accessToken: "token", expiresAt: Math.floor(Date.now() / 1000) + 1000 }, process.env.SESSION_SECRET!);
  const headers = { cookie: `${SESSION_COOKIE}=${cookie}` };
  const originalFetch = global.fetch;
  const calls: URL[] = [];
  global.fetch = async input => {
    const url = new URL(String(input));
    calls.push(url);
    return Response.json(url.searchParams.has("filter[active]") ? [] : [
      { id: 1, begin_at: "2026-06-30T16:30:00Z", end_at: "2026-06-30T17:15:00Z" },
    ]);
  };
  try {
    for (const start of ["", "bad", "2026-13", "2026-00", "2026-7", "2026-07-01", "1969-12", "9999-12"]) {
      const response = await logtime(new NextRequest(`https://logtime.example.com/api/logtime?timezone=UTC&start=${start}`, { headers }));
      assert.equal(response.status, 400, start);
      assert.equal((await response.json()).code, "period");
    }
    assert.equal(calls.length, 0);
    const response = await logtime(new NextRequest("https://logtime.example.com/api/logtime?timezone=Asia%2FBangkok&start=2026-07", { headers }));
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.startMonth, "2026-07");
    assert.equal(result.totalMinutes, 15);
    assert.equal(calls.find(url => url.searchParams.has("range[end_at]"))?.searchParams.get("range[end_at]")?.split(",")[0], "2026-06-30T17:00:00.000Z");
  } finally { global.fetch = originalFetch; }
});

test("search resolves a login with the viewer's token and calculates only that user's locations", async () => {
  const cookie = await createSession({ userId: 42, login: "testuser", accessToken: "viewer-private-token", expiresAt: Math.floor(Date.now() / 1000) + 1000 }, process.env.SESSION_SECRET!);
  const originalFetch = global.fetch;
  const paths: string[] = [];
  global.fetch = async (input, init) => {
    const url = new URL(String(input));
    paths.push(url.pathname);
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer viewer-private-token");
    if (url.pathname === "/v2/users/other-user") return Response.json({ id: 88, login: "other-user", email: "never-return@example.com" });
    assert.equal(url.pathname, "/v2/users/88/locations");
    return Response.json(url.searchParams.has("filter[active]") ? [] : [
      { id: 1, begin_at: "2026-09-01T10:00:00Z", end_at: "2026-09-01T11:30:00Z" },
    ]);
  };
  try {
    const query = new URLSearchParams({ timezone: "UTC", start: "2026-09", login: " @Other-User " });
    const response = await logtime(new NextRequest(`https://logtime.example.com/api/logtime?${query}`, { headers: { cookie: `${SESSION_COOKIE}=${cookie}` } }));
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.user, { id: 88, login: "other-user" });
    assert.equal(body.totalMinutes, 90);
    assert.equal(paths.length, 3);
    assert.match(response.headers.get("cache-control")!, /no-store/);
    assert.equal(JSON.stringify(body).includes("viewer-private-token"), false);
    assert.equal(JSON.stringify(body).includes("never-return@example.com"), false);
  } finally { global.fetch = originalFetch; }
});

test("rejects anonymous or invalid login searches before calling 42", async () => {
  const cookie = await createSession({ userId: 42, login: "testuser", accessToken: "token", expiresAt: Math.floor(Date.now() / 1000) + 1000 }, process.env.SESSION_SECRET!);
  const originalFetch = global.fetch;
  let requests = 0;
  global.fetch = async () => { requests++; return Response.json([]); };
  try {
    const anonymous = await logtime(new NextRequest("https://logtime.example.com/api/logtime?login=other-user"));
    assert.equal(anonymous.status, 401);
    for (const login of ["", " ", "../me", "a/b", "@", "a?b", "a".repeat(65)]) {
      const query = new URLSearchParams({ login });
      const response = await logtime(new NextRequest(`https://logtime.example.com/api/logtime?${query}`, { headers: { cookie: `${SESSION_COOKIE}=${cookie}` } }));
      assert.equal(response.status, 400, login);
      assert.equal((await response.json()).code, "login");
    }
    assert.equal(requests, 0);
  } finally { global.fetch = originalFetch; }
});

test("a missing or forbidden searched user returns an error instead of a total", async () => {
  const cookie = await createSession({ userId: 42, login: "testuser", accessToken: "token", expiresAt: Math.floor(Date.now() / 1000) + 1000 }, process.env.SESSION_SECRET!);
  const originalFetch = global.fetch;
  try {
    for (const [status, code] of [[404, "user_not_found"], [403, "forbidden"]] as const) {
      global.fetch = async () => Response.json({}, { status });
      const response = await logtime(new NextRequest("https://logtime.example.com/api/logtime?login=missing", { headers: { cookie: `${SESSION_COOKIE}=${cookie}` } }));
      assert.equal(response.status, status);
      const body = await response.json();
      assert.equal(body.code, code);
      assert.equal(body.totalMinutes, undefined);
    }
  } finally { global.fetch = originalFetch; }
});

test("logout rejects cross-origin requests and expires the session on a same-origin POST", async () => {
  assert.equal((await logout(new NextRequest("https://logtime.example.com/api/auth/logout", { method: "POST", headers: { origin: "https://other.example.com" } }))).status, 403);
  const response = await logout(new NextRequest("https://logtime.example.com/api/auth/logout", { method: "POST", headers: { origin: "https://logtime.example.com" } }));
  assert.equal(response.status, 303);
  assert.equal(response.cookies.get(SESSION_COOKIE)?.value, "");
  assert.match(response.headers.get("set-cookie")!, /Max-Age=0/);
});

test("reports rejected OAuth credentials without logging provider descriptions or secrets", async () => {
  const originalFetch = global.fetch;
  const originalError = console.error;
  const logs: unknown[][] = [];
  console.error = (...args: unknown[]) => { logs.push(args); };
  global.fetch = async () => Response.json({ error: "invalid_client", error_description: "sensitive-provider-detail" }, { status: 401 });
  try {
    const response = await callback(new NextRequest("https://logtime.example.com/api/auth/callback?state=expected&code=private-authorization-code", {
      headers: { cookie: `${STATE_COOKIE}=expected` },
    }));
    assert.equal(new URL(response.headers.get("location")!).searchParams.get("error"), "oauth_credentials");
    const diagnostic = JSON.stringify(logs);
    assert.match(diagnostic, /token_exchange/);
    assert.match(diagnostic, /invalid_client/);
    assert.match(diagnostic, /401/);
    for (const secret of ["sensitive-provider-detail", "private-authorization-code", "test-client-secret"]) assert.equal(diagnostic.includes(secret), false);
  } finally { global.fetch = originalFetch; console.error = originalError; }
});

test("distinguishes a profile failure from a token failure and omits the token from diagnostics", async () => {
  const originalFetch = global.fetch;
  const originalError = console.error;
  const logs: unknown[][] = [];
  console.error = (...args: unknown[]) => { logs.push(args); };
  global.fetch = async input => String(input).endsWith("/oauth/token")
    ? Response.json({ access_token: "secret-token-never-log", expires_in: 7200 })
    : Response.json({ error: "forbidden" }, { status: 403 });
  try {
    const response = await callback(new NextRequest("https://logtime.example.com/api/auth/callback?state=expected&code=test-code", {
      headers: { cookie: `${STATE_COOKIE}=expected` },
    }));
    assert.equal(new URL(response.headers.get("location")!).searchParams.get("error"), "oauth_profile");
    const diagnostic = JSON.stringify(logs);
    assert.match(diagnostic, /profile/);
    assert.match(diagnostic, /403/);
    assert.equal(diagnostic.includes("secret-token-never-log"), false);
  } finally { global.fetch = originalFetch; console.error = originalError; }
});

test("identifies an upstream browser challenge without logging its HTML", async () => {
  const originalFetch = global.fetch;
  const originalError = console.error;
  const logs: unknown[][] = [];
  console.error = (...args: unknown[]) => { logs.push(args); };
  global.fetch = async () => new Response("<html>private-challenge-body</html>", { status: 403,
    headers: { "content-type": "text/html", server: "cloudflare", "cf-mitigated": "challenge" } });
  try {
    const response = await callback(new NextRequest("https://logtime.example.com/api/auth/callback?state=expected&code=test-code", {
      headers: { cookie: `${STATE_COOKIE}=expected` },
    }));
    assert.equal(new URL(response.headers.get("location")!).searchParams.get("error"), "oauth_blocked");
    assert.match(JSON.stringify(logs), /cloudflareChallenge/);
    assert.equal(JSON.stringify(logs).includes("private-challenge-body"), false);
  } finally { global.fetch = originalFetch; console.error = originalError; }
});
