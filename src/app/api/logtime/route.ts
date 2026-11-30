import { NextRequest, NextResponse } from "next/server";
import { getConfig, privateHeaders, SESSION_COOKIE } from "@/lib/config";
import { FortyTwoApiError, FortyTwoClient } from "@/lib/forty-two";
import { calculateLogtime, startOfTracking } from "@/lib/logtime";
import { readSession } from "@/lib/session";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const error = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: privateHeaders });
  let config: ReturnType<typeof getConfig>;
  try { config = getConfig(); } catch { return error("La connexion 42 n’est pas encore configurée.", 503); }
  const session = await readSession(request.cookies.get(SESSION_COOKIE)?.value, config.sessionSecret);
  if (!session) return error("Ta session a expiré. Reconnecte-toi avec 42.", 401);
  const timeZone = request.nextUrl.searchParams.get("timezone") ?? "UTC";
  let start: number;
  try { start = startOfTracking(timeZone); } catch { return error("Ce fuseau horaire n’est pas valide.", 400); }
  const now = new Date();
  try {
    const locations = now.getTime() < start ? [] : await new FortyTwoClient(session.accessToken)
      .getLocations(session.userId, new Date(start).toISOString(), now.toISOString());
    return NextResponse.json(calculateLogtime(locations, { now, timeZone }), { headers: privateHeaders });
  } catch (cause) {
    if (cause instanceof FortyTwoApiError) {
      if (cause.status === 401) return error("Ta session a expiré. Reconnecte-toi avec 42.", 401);
      if (cause.status === 403) return error("42 ne permet pas à cette application de lire tes connexions.", 403);
      if (cause.status === 429) return error("La limite de requêtes de l’API 42 est atteinte. Réessaie un peu plus tard.", 429);
    }
    return error("Impossible de récupérer l’historique complet auprès de 42. Réessaie dans un instant.", 502);
  }
}
