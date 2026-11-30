import { NextRequest, NextResponse } from "next/server";
import { cookieOptions, getConfig, privateHeaders, SESSION_COOKIE, STATE_COOKIE } from "@/lib/config";
import { exchangeCode, FortyTwoClient } from "@/lib/forty-two";
import { createSession, validOAuthState } from "@/lib/session";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  let config: ReturnType<typeof getConfig>;
  try { config = getConfig(); } catch {
    return NextResponse.json({ error: "La connexion 42 n’est pas encore configurée." }, { status: 503, headers: privateHeaders });
  }
  const redirect = (error?: string) => {
    const response = NextResponse.redirect(new URL(error ? `/?error=${error}` : "/", config.appUrl), { headers: privateHeaders });
    response.cookies.set(STATE_COOKIE, "", { ...cookieOptions(config.secure), maxAge: 0 });
    return response;
  };
  if (!validOAuthState(request.cookies.get(STATE_COOKIE)?.value, request.nextUrl.searchParams.get("state") ?? undefined)) {
    return redirect("state");
  }
  if (request.nextUrl.searchParams.has("error")) return redirect("denied");
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return redirect("oauth");
  try {
    const token = await exchangeCode(code, config);
    const user = await new FortyTwoClient(token.accessToken).getMe();
    const session = await createSession({ userId: user.id, login: user.login, ...token }, config.sessionSecret);
    const response = redirect();
    response.cookies.set(SESSION_COOKIE, session, { ...cookieOptions(config.secure),
      maxAge: Math.max(0, token.expiresAt - Math.floor(Date.now() / 1000)) });
    return response;
  } catch {
    // Never put the authorization code, token or provider response in logs/URLs.
    return redirect("oauth");
  }
}
