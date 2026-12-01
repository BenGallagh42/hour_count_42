import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookieOptions, getConfig, privateHeaders, STATE_COOKIE } from "@/lib/config";

export const runtime = "nodejs";

export async function GET(request?: NextRequest) {
  try {
    const config = getConfig();
    const nonce = randomBytes(32).toString("hex");
    const state = request?.nextUrl.searchParams.get("view") === "planner" ? `planner.${nonce}` : nonce;
    const url = new URL("https://api.intra.42.fr/oauth/authorize");
    url.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: config.callbackUrl,
      response_type: "code", scope: "public", state }).toString();
    const response = NextResponse.redirect(url, { headers: privateHeaders });
    response.cookies.set(STATE_COOKIE, state, { ...cookieOptions(config.secure), maxAge: 600 });
    return response;
  } catch {
    return NextResponse.json({ error: "La connexion 42 n’est pas encore configurée." }, { status: 503, headers: privateHeaders });
  }
}
