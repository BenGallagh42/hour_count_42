export function getConfig() {
  const clientId = process.env.FORTY_TWO_CLIENT_ID?.trim();
  const clientSecret = process.env.FORTY_TWO_CLIENT_SECRET?.trim();
  const sessionSecret = process.env.SESSION_SECRET?.trim();
  const rawUrl = process.env.APP_URL?.trim();
  if (!clientId || !clientSecret || !sessionSecret || sessionSecret.length < 32 || !rawUrl ||
    clientId.startsWith("your_") || clientSecret.startsWith("your_") || sessionSecret.startsWith("replace_")) {
    throw new Error("Missing application configuration");
  }
  const url = new URL(rawUrl);
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
    (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) {
    throw new Error("APP_URL must be the public HTTPS origin (or localhost for development)");
  }
  return { clientId, clientSecret, sessionSecret, appUrl: url.origin, callbackUrl: `${url.origin}/api/auth/callback`, secure: url.protocol === "https:" };
}

export const SESSION_COOKIE = "logtime42_session";
export const STATE_COOKIE = "logtime42_state";
export const cookieOptions = (secure: boolean) => ({ httpOnly: true, secure, sameSite: "lax" as const, path: "/" });
export const privateHeaders = { "Cache-Control": "private, no-store, max-age=0", "Vary": "Cookie" };
