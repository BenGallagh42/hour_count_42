import { NextRequest, NextResponse } from "next/server";
import { cookieOptions, getConfig, privateHeaders, SESSION_COOKIE, STATE_COOKIE } from "@/lib/config";
import { exchangeCode, FortyTwoApiError, FortyTwoClient, FortyTwoTokenExpiryError } from "@/lib/forty-two";
import { createSession, validOAuthState } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  let config: ReturnType<typeof getConfig>;
  try { config = getConfig(); } catch {
    return NextResponse.json({ error: "La connexion 42 n’est pas encore configurée." }, { status: 503, headers: privateHeaders });
  }
  const state = request.cookies.get(STATE_COOKIE)?.value;
  const redirect = (error?: string) => {
    const destination = new URL("/", config.appUrl);
    if (state?.startsWith("planner.")) destination.searchParams.set("view", "planner");
    if (error) destination.searchParams.set("error", error);
    const response = NextResponse.redirect(destination, { headers: privateHeaders });
    response.cookies.set(STATE_COOKIE, "", { ...cookieOptions(config.secure), maxAge: 0 });
    return response;
  };
  if (!validOAuthState(state, request.nextUrl.searchParams.get("state") ?? undefined)) {
    return redirect("state");
  }
  if (request.nextUrl.searchParams.has("error")) return redirect("denied");
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return redirect("oauth");
  let stage = "token_exchange";
  const startedAt = Date.now();
  try {
    const token = await exchangeCode(code, config);
    stage = "profile";
    const user = await new FortyTwoClient(token.accessToken).getMe();
    stage = "session";
    const maxAge = token.expiresAt - Math.floor(Date.now() / 1000);
    if (maxAge <= 0) throw new FortyTwoTokenExpiryError();
    const session = await createSession({ userId: user.id, login: user.login, ...token }, config.sessionSecret);
    const response = redirect();
    response.cookies.set(SESSION_COOKIE, session, { ...cookieOptions(config.secure), maxAge });
    console.info("[42 OAuth] Session created", { validForSeconds: maxAge, cookieBytes: Buffer.byteLength(session) });
    return response;
  } catch (cause) {
    const apiError = cause instanceof FortyTwoApiError ? cause : undefined;
    const kind = cause instanceof FortyTwoTokenExpiryError ? "token_expired" : apiError ? "api" : cause instanceof Error && ["TimeoutError", "AbortError"].includes(cause.name)
      ? "timeout" : cause instanceof SyntaxError ? "invalid_json" : "internal";
    // Log only controlled classifications. Do not log the error object/message,
    // request URL, provider body, authorization code, token or secret.
    console.error("[42 OAuth] Authentication failed", {
      stage, kind, status: apiError?.status, providerCode: apiError?.providerCode,
      upstream: apiError?.upstream,
      elapsedMs: Date.now() - startedAt,
    });
    if (cause instanceof FortyTwoTokenExpiryError) return redirect("oauth_expired");
    if (apiError?.upstream?.cloudflareChallenge) return redirect("oauth_blocked");
    if (apiError?.providerCode === "invalid_client" || apiError?.providerCode === "unauthorized_client") return redirect("oauth_credentials");
    if (apiError?.providerCode === "invalid_grant") return redirect("oauth_expired");
    return redirect(stage === "token_exchange" ? "oauth_token" : stage === "profile" ? "oauth_profile" : "oauth_session");
  }
}
