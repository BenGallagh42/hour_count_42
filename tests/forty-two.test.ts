import assert from "node:assert/strict";
import { test } from "node:test";
import { FortyTwoClient, FortyTwoApiError } from "../src/lib/forty-two";

const since = "2026-08-31T17:00:00.000Z";
const snapshot = "2026-11-30T12:00:00.000Z";
const location = (id: number, end_at: string | null = "2026-09-01T02:00:00Z") => ({
  id, begin_at: "2026-08-31T15:00:00Z", end_at, primary: true, host: "c1r1p1", campus_id: 1,
  user: { id: 42, login: "testuser", url: "https://api.intra.42.fr/v2/users/testuser" },
});

test("paginates closed and active locations and retains sessions that began before September", async () => {
  const calls: URL[] = [];
  const client = new FortyTwoClient("private-token", {
    sleep: async () => {},
    fetch: async (input, init) => {
      const url = new URL(String(input));
      calls.push(url);
      assert.equal(url.pathname, "/v2/users/42/locations");
      assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer private-token");
      if (url.searchParams.get("filter[active]") === "true") return Response.json([location(3, null)]);
      const range = url.searchParams.get("range[end_at]")!.split(",");
      assert.equal(range[0], since);
      assert.ok(Date.parse(range[1]) >= Date.parse(snapshot));
      assert.equal(url.searchParams.has("range[begin_at]"), false);
      if (url.searchParams.get("page[number]") === "1") {
        return Response.json([location(1)], { headers: { Link: '<https://api.intra.42.fr/v2/users/42/locations?page[number]=2>; rel="next"' } });
      }
      return Response.json([location(2)]);
    },
  });
  assert.deepEqual((await client.getLocations(42, since, snapshot)).map(l => l.id).sort(), [1, 2, 3]);
  assert.equal(calls.length, 3);
});

test("does not lose a session that closes just after the calculation snapshot", async () => {
  const calculationTime = new Date(Date.now() - 2000).toISOString();
  const endedAt = new Date(Date.now() - 1000).toISOString();
  const client = new FortyTwoClient("token", {
    sleep: async () => {},
    fetch: async input => {
      const url = new URL(String(input));
      if (url.searchParams.has("filter[active]")) return Response.json([]);
      const upperBound = url.searchParams.get("range[end_at]")!.split(",")[1];
      return Response.json(Date.parse(upperBound) >= Date.parse(endedAt) ? [location(7, endedAt)] : []);
    },
  });
  assert.deepEqual((await client.getLocations(42, since, calculationTime)).map(l => l.id), [7]);
});

test("never returns partial totals when a later page fails", async () => {
  let count = 0;
  const client = new FortyTwoClient("token", {
    sleep: async () => {},
    fetch: async () => ++count === 1
      ? Response.json([location(1)], { headers: { Link: '<https://api.intra.42.fr/v2/users/42/locations?page=2>; rel="next"' } })
      : Response.json({ error: "unavailable" }, { status: 503 }),
  });
  await assert.rejects(client.getLocations(42, since, snapshot), FortyTwoApiError);
});

test("briefly retries rate limits, but surfaces a long rate limit without returning zero", async () => {
  let count = 0;
  const client = new FortyTwoClient("token", {
    sleep: async () => {},
    fetch: async () => ++count === 1
      ? Response.json({}, { status: 429, headers: { "Retry-After": "0" } })
      : Response.json({ id: 42, login: "testuser" }),
  });
  assert.deepEqual(await client.getMe(), { id: 42, login: "testuser" });
  const limited = new FortyTwoClient("token", {
    sleep: async () => {},
    fetch: async () => Response.json({}, { status: 429, headers: { "Retry-After": "3600" } }),
  });
  await assert.rejects(limited.getMe(), (error: unknown) => error instanceof FortyTwoApiError && error.status === 429);
});

test("rejects malformed data and unauthorized responses", async () => {
  const malformed = new FortyTwoClient("token", { sleep: async () => {}, fetch: async () => Response.json([{ id: 1, begin_at: "bad", end_at: null }]) });
  await assert.rejects(malformed.getLocations(42, since, snapshot));
  const denied = new FortyTwoClient("token", { sleep: async () => {}, fetch: async () => Response.json({}, { status: 401 }) });
  await assert.rejects(denied.getMe(), (error: unknown) => error instanceof FortyTwoApiError && error.status === 401);
});

test("resolves an exact login and returns only the public identity needed by the dashboard", async () => {
  const client = new FortyTwoClient("viewer-token", { sleep: async () => {}, fetch: async (input, init) => {
    assert.equal(String(input), "https://api.intra.42.fr/v2/users/other-user");
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer viewer-token");
    return Response.json({ id: 88, login: "other-user", email: "private@example.com", phone: "private" });
  } });
  assert.deepEqual(await client.getUser("other-user"), { id: 88, login: "other-user" });
});

test("never substitutes another identity when the provider resolves a different login", async () => {
  const client = new FortyTwoClient("token", { sleep: async () => {}, fetch: async () => Response.json({ id: 123, login: "someone-else" }) });
  await assert.rejects(client.getUser("123"), (error: unknown) => error instanceof FortyTwoApiError && error.status === 404);
});
