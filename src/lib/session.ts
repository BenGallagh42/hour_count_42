import { createHash, timingSafeEqual } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";

export type Session = { userId: number; login: string; accessToken: string; expiresAt: number };
const issuer = "42-logtime";

function key(secret: string) {
  if (secret.length < 32) throw new Error("SESSION_SECRET must have at least 32 characters");
  return createHash("sha256").update(secret).digest();
}

export async function createSession(session: Session, secret: string) {
  return new EncryptJWT({ ...session })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt().setIssuer(issuer).setAudience(issuer)
    .setExpirationTime(session.expiresAt).encrypt(key(secret));
}

export async function readSession(cookie: string | undefined, secret: string): Promise<Session | null> {
  if (!cookie) return null;
  try {
    const { payload } = await jwtDecrypt(cookie, key(secret), {
      issuer, audience: issuer, keyManagementAlgorithms: ["dir"], contentEncryptionAlgorithms: ["A256GCM"],
    });
    if (!Number.isSafeInteger(payload.userId) || Number(payload.userId) <= 0 ||
      typeof payload.login !== "string" || !payload.login ||
      typeof payload.accessToken !== "string" || !payload.accessToken ||
      typeof payload.expiresAt !== "number" || payload.expiresAt <= Date.now() / 1000) return null;
    return { userId: Number(payload.userId), login: payload.login, accessToken: payload.accessToken, expiresAt: payload.expiresAt };
  } catch { return null; }
}

export function validOAuthState(expected: string | undefined, received: string | undefined): boolean {
  if (!expected || !received) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}
