import { Temporal } from "@js-temporal/polyfill";
import type { Location } from "./logtime";
import { normalizeLogin } from "./user-search";

const ORIGIN = "https://api.intra.42.fr";
const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
// Shared by clients in this server instance. Other Vercel instances can still
// hit the app-wide quota, so 429 must also be handled explicitly.
let nextRequestAt = 0;

type UpstreamInfo = { format: "json" | "html" | "other"; cloudflare: boolean; cloudflareChallenge: boolean };

export class FortyTwoApiError extends Error {
  constructor(public status: number, public retryAfter?: number, public providerCode?: string, public upstream?: UpstreamInfo) {
    super(`42 API request failed (${status})`);
  }
}

type ClientOptions = { fetch?: typeof fetch; sleep?: (milliseconds: number) => Promise<void> };

export class FortyTwoClient {
  private fetcher: typeof fetch;
  private sleep: (milliseconds: number) => Promise<void>;
  private deadline = Date.now() + 50_000;

  constructor(private accessToken: string, options: ClientOptions = {}) {
    this.fetcher = options.fetch ?? fetch;
    this.sleep = options.sleep ?? pause;
  }

  private async request(path: string): Promise<Response> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const wait = Math.max(0, nextRequestAt - Date.now());
      if (Date.now() + wait > this.deadline) throw new FortyTwoApiError(504);
      nextRequestAt = Date.now() + wait + 550;
      await this.sleep(wait);
      let response: Response;
      try {
        response = await this.fetcher(`${ORIGIN}${path}`, {
          headers: { Authorization: `Bearer ${this.accessToken}`, Accept: "application/json" },
          cache: "no-store", signal: AbortSignal.timeout(Math.max(1, Math.min(10_000, this.deadline - Date.now()))),
        });
      } catch { throw new FortyTwoApiError(504); }
      if (response.ok) return response;
      const retryHeader = response.headers.get("Retry-After");
      const retryAfter = retryHeader && /^\d+$/.test(retryHeader)
        ? Number(retryHeader) : retryHeader ? Math.max(0, Math.ceil((Date.parse(retryHeader) - Date.now()) / 1000)) : 1;
      if (response.status === 429 && attempt < 2 && Number.isFinite(retryAfter) && retryAfter <= 3) {
        await this.sleep(Math.max(550, retryAfter * 1000));
        continue;
      }
      throw new FortyTwoApiError(response.status, Number.isFinite(retryAfter) ? retryAfter : undefined);
    }
    throw new FortyTwoApiError(429);
  }

  private async user(path: string): Promise<{ id: number; login: string }> {
    const data = await (await this.request(path)).json();
    if (!Number.isSafeInteger(data?.id) || data.id <= 0 || typeof data.login !== "string" || !data.login) {
      throw new FortyTwoApiError(502);
    }
    return { id: data.id, login: data.login };
  }

  async getMe(): Promise<{ id: number; login: string }> {
    return this.user("/v2/me");
  }

  async getUser(login: string): Promise<{ id: number; login: string }> {
    const normalized = normalizeLogin(login);
    if (!normalized) throw new FortyTwoApiError(400);
    const user = await this.user(`/v2/users/${encodeURIComponent(normalized)}`);
    // Numeric paths may be interpreted by 42 as an ID. Never show a different
    // person's history when the caller asked for an exact login.
    if (user.login !== normalized) throw new FortyTwoApiError(404);
    return user;
  }

  private async locations(userId: number, filters: Record<string, string>): Promise<Location[]> {
    const locations: Location[] = [];
    for (let page = 1; page <= 100; page++) {
      const query = new URLSearchParams({ ...filters, sort: "id", "page[size]": "100", "page[number]": String(page) });
      const response = await this.request(`/v2/users/${userId}/locations?${query}`);
      const data: unknown = await response.json();
      if (!Array.isArray(data)) throw new FortyTwoApiError(502);
      for (const item of data) {
        if (!item || !Number.isSafeInteger(item.id) || typeof item.begin_at !== "string" ||
          (item.end_at !== null && typeof item.end_at !== "string")) throw new FortyTwoApiError(502);
        try {
          Temporal.Instant.from(item.begin_at);
          if (item.end_at !== null) Temporal.Instant.from(item.end_at);
        } catch { throw new FortyTwoApiError(502); }
        locations.push({ id: item.id, begin_at: item.begin_at, end_at: item.end_at });
      }
      const hasNext = /rel=["']?next["']?(?:[,;\s]|$)/.test(response.headers.get("Link") ?? "");
      if (!hasNext && data.length < 100) return locations;
    }
    // A truncated history is an error, never a plausible-looking partial total.
    throw new FortyTwoApiError(504);
  }

  async getLocations(userId: number, since: string, snapshot: string): Promise<Location[]> {
    if (!Number.isSafeInteger(userId) || userId <= 0) throw new FortyTwoApiError(400);
    // Read active sessions first, then include sessions that closed during the
    // fetch. The calculator still clips every interval to the original snapshot.
    const active = await this.locations(userId, { "filter[active]": "true" });
    const through = new Date(Math.max(Date.now(), Date.parse(snapshot))).toISOString();
    const closed = await this.locations(userId, { "range[end_at]": `${since},${through}` });
    return [...new Map([...active, ...closed].map(location => [location.id, location])).values()];
  }
}

export class FortyTwoTokenExpiryError extends Error {
  constructor() { super("42 returned an access token too close to expiration"); }
}

type OAuthConfig = { clientId: string; clientSecret: string; callbackUrl: string };
type OAuthToken = { access_token: string; expires_in: number; refresh_token?: string };

async function requestToken(parameters: Record<string, string>, config: OAuthConfig): Promise<OAuthToken> {
  const response = await fetch(`${ORIGIN}/oauth/token`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(10_000),
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ ...parameters, client_id: config.clientId, client_secret: config.clientSecret }),
  });
  if (!response.ok) {
    const contentType = response.headers.get("content-type") ?? "";
    const upstream: UpstreamInfo = {
      format: contentType.includes("application/json") ? "json" : contentType.includes("text/html") ? "html" : "other",
      cloudflare: response.headers.get("server")?.toLowerCase() === "cloudflare",
      cloudflareChallenge: response.headers.get("cf-mitigated") === "challenge",
    };
    const body = await response.json().catch(() => null);
    // Only retain standard OAuth error names, never arbitrary descriptions that
    // might echo an authorization code, application secret or access token.
    const allowed = ["invalid_client", "invalid_grant", "invalid_request", "unauthorized_client",
      "unsupported_grant_type", "invalid_scope", "server_error", "temporarily_unavailable"];
    const providerCode = typeof body?.error === "string" && allowed.includes(body.error) ? body.error : undefined;
    throw new FortyTwoApiError(response.status, undefined, providerCode, upstream);
  }
  const data = await response.json();
  if (typeof data?.access_token !== "string" || !data.access_token ||
    typeof data.expires_in !== "number" || !Number.isFinite(data.expires_in) || data.expires_in <= 0) throw new FortyTwoApiError(502);
  return data;
}

export async function exchangeCode(code: string, config: OAuthConfig) {
  let data = await requestToken({ grant_type: "authorization_code", code, redirect_uri: config.callbackUrl }, config);
  // A new authorization can return a reused token with only seconds remaining.
  // Leave time for the profile request and the session's 30-second safety margin.
  if (data.expires_in <= 120) {
    if (typeof data.refresh_token !== "string" || !data.refresh_token) throw new FortyTwoTokenExpiryError();
    console.info("[42 OAuth] Renewing expiring access token", { remainingSeconds: data.expires_in });
    data = await requestToken({ grant_type: "refresh_token", refresh_token: data.refresh_token }, config);
  }
  // Refresh at most once. Never turn another short-lived token into a dead cookie.
  if (data.expires_in <= 120) throw new FortyTwoTokenExpiryError();
  return { accessToken: data.access_token, expiresAt: Math.floor(Date.now() / 1000) + Math.floor(data.expires_in) - 30 };
}
