import { cookies } from "next/headers";
import { getConfig, SESSION_COOKIE } from "@/lib/config";
import { readSession } from "@/lib/session";
import Dashboard from "./dashboard";

const authErrors: Record<string, string> = {
  state: "Cette demande de connexion a expiré. Tu peux réessayer.",
  denied: "La connexion a été annulée. Autorise l’accès pour voir tes heures.",
  oauth: "La connexion à 42 n’a pas abouti. Réessaie dans un instant.",
  oauth_credentials: "42 refuse les identifiants de l’application. Son UID et son Secret doivent être vérifiés dans la configuration du site.",
  oauth_expired: "L’autorisation 42 a expiré ou a déjà été utilisée. Relance la connexion depuis le bouton ci-dessous.",
  oauth_token: "Impossible de finaliser l’autorisation auprès de 42. Réessaie dans un instant.",
  oauth_profile: "L’autorisation 42 a réussi, mais ton profil n’a pas pu être récupéré. Réessaie dans un instant.",
  oauth_session: "Ton profil 42 a été récupéré, mais la session n’a pas pu être créée. Réessaie dans un instant.",
  oauth_blocked: "La protection de l’API 42 bloque la connexion depuis le serveur du site. L’administrateur doit faire vérifier cet accès auprès de 42.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  let configured = true;
  let session = null;
  try {
    const config = getConfig();
    session = await readSession((await cookies()).get(SESSION_COOKIE)?.value, config.sessionSecret);
  } catch { configured = false; }
  const { error } = await searchParams;
  return (
    <main className="shell">
      <header className="header">
        <a className="brand" href="/" aria-label="42 Logtime, accueil"><span className="brand-number">42</span><span className="brand-divider" />logtime</a>
        {session && <form action="/api/auth/logout" method="post"><button className="text-button" type="submit">Se déconnecter</button></form>}
      </header>
      {session ? <Dashboard login={session.login} /> : (
        <section className="login-panel">
          <div className="clock-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="12" /><path d="M16 9v7l5 3" /></svg></div>
          <h1>Tes heures.<br />Mois par mois.</h1>
          <p className="intro">Tout ton logtime 42 depuis septembre 2026,<br className="desktop-break" /> en heures et en minutes.</p>
          {error && authErrors[error] && <p className="notice" role="alert">{authErrors[error]}</p>}
          {configured ? <a className="primary-button login-button" href="/api/auth/login">Se connecter avec 42</a> : <p className="notice" role="status">La connexion 42 n’est pas encore configurée.</p>}
          <p className="login-note">Connecte-toi avec ton compte de l’Intra.</p>
        </section>
      )}
      <footer className="footer"><span>Un petit outil pour compter tes heures.</span><span>Non affilié à 42.</span></footer>
    </main>
  );
}
