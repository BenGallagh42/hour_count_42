import assert from "node:assert/strict";
import { test } from "node:test";
import { createSession, readSession, validOAuthState } from "../src/lib/session";

const secret = "a-test-secret-with-at-least-32-characters";
const session = { userId: 42, login: "testuser", accessToken: "private-42-token", expiresAt: Math.floor(Date.now() / 1000) + 3600 };

test("encrypts the API token and recovers only a valid authenticated session", async () => {
  const encrypted = await createSession(session, secret);
  assert.equal(encrypted.includes(session.accessToken), false);
  assert.deepEqual(await readSession(encrypted, secret), session);
  assert.equal(await readSession(encrypted, "another-secret-with-at-least-32-characters"), null);
  assert.equal(await readSession(encrypted.slice(0, -8) + "tampered", secret), null);
});

test("rejects expired, missing and malformed session cookies", async () => {
  const encrypted = await createSession({ ...session, expiresAt: 1000 }, secret);
  assert.equal(await readSession(encrypted, secret), null);
  assert.equal(await readSession(undefined, secret), null);
  assert.equal(await readSession("not-a-session", secret), null);
});

test("requires a long secret and a matching nonempty OAuth state", async () => {
  await assert.rejects(createSession(session, "short"));
  assert.equal(validOAuthState("same-state", "same-state"), true);
  assert.equal(validOAuthState("expected", "different"), false);
  assert.equal(validOAuthState(undefined, undefined), false);
  assert.equal(validOAuthState("", ""), false);
  assert.equal(validOAuthState("abc", "abcd"), false);
});
