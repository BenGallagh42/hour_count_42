import { NextRequest, NextResponse } from "next/server";
import { cookieOptions, getConfig, privateHeaders, SESSION_COOKIE, STATE_COOKIE } from "@/lib/config";

export async function POST(request: NextRequest) {
  const config = getConfig();
  if (request.headers.get("origin") !== config.appUrl) {
    return NextResponse.json({ error: "Requête non autorisée." }, { status: 403, headers: privateHeaders });
  }
  const response = NextResponse.redirect(new URL("/", config.appUrl), { status: 303, headers: privateHeaders });
  for (const name of [SESSION_COOKIE, STATE_COOKIE]) {
    response.cookies.set(name, "", { ...cookieOptions(config.secure), maxAge: 0 });
  }
  return response;
}
