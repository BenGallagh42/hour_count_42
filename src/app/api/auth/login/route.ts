import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookieOptions, getConfig, privateHeaders, STATE_COOKIE } from "@/lib/config";

export const runtime = "nodejs";

export async function GET() {
  try {
    const config = getConfig();
    const state = randomBytes(32).toString("hex");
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
