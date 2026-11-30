import { NextRequest, NextResponse } from "next/server";
import { getConfig, privateHeaders, SESSION_COOKIE } from "@/lib/config";
import { FortyTwoApiError, FortyTwoClient } from "@/lib/forty-two";
import { calculateLogtime, startOfTracking } from "@/lib/logtime";
import { readSession } from "@/lib/session";
import { messages, type ApiErrorCode } from "@/lib/i18n";
import { currentMonth, isValidStartMonth, START_MONTH } from "@/lib/period";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const error = (code: ApiErrorCode, status: number) => NextResponse.json({ code, error: messages.en.apiErrors[code] }, { status, headers: privateHeaders });
  let config: ReturnType<typeof getConfig>;
  try { config = getConfig(); } catch { return error("configuration", 503); }
  const session = await readSession(request.cookies.get(SESSION_COOKIE)?.value, config.sessionSecret);
  if (!session) return error("expired", 401);
  const timeZone = request.nextUrl.searchParams.get("timezone") ?? "UTC";
  const now = new Date();
  let latestMonth: string;
  try { latestMonth = currentMonth(timeZone, now); } catch { return error("timezone", 400); }
  const startMonth = request.nextUrl.searchParams.get("start") ?? START_MONTH;
  if (!isValidStartMonth(startMonth, latestMonth)) return error("period", 400);
  let start: number;
  try { start = startOfTracking(timeZone, startMonth); } catch { return error("period", 400); }
  try {
    const locations = now.getTime() < start ? [] : await new FortyTwoClient(session.accessToken)
      .getLocations(session.userId, new Date(start).toISOString(), now.toISOString());
    return NextResponse.json(calculateLogtime(locations, { now, timeZone, startMonth }), { headers: privateHeaders });
  } catch (cause) {
    if (cause instanceof FortyTwoApiError) {
      if (cause.status === 401) return error("expired", 401);
      if (cause.status === 403) return error("forbidden", 403);
      if (cause.status === 429) return error("rate_limit", 429);
    }
    return error("history", 502);
  }
}
