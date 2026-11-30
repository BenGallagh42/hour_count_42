import type { Logtime } from "./logtime";

export type LogtimeResult = Logtime & { user: { id: number; login: string } };

export function normalizeLogin(value: string): string | null {
  const login = value.trim().replace(/^@/, "").toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{0,63}$/.test(login) ? login : null;
}
