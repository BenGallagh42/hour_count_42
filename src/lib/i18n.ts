export type Locale = "en" | "fr";
export const LANGUAGE_COOKIE = "logtime42_language";
export const getLocale = (value?: string): Locale => value === "fr" ? "fr" : "en";
export const intlLocales = { en: "en-GB", fr: "fr-FR" };

const en = {
  description: "Your hours at 42, month by month, since September 2026.",
  home: "42 Logtime, home", language: "Language", logout: "Sign out",
  headline: "Your hours.", headlineSecond: "Month by month.",
  intro: "All your 42 logtime since September 2026,", introSecond: "in hours and minutes.",
  login: "Sign in with 42", loginNote: "Sign in with your Intra account.",
  notConfigured: "42 sign-in is not configured yet.",
  footer: "A small tool to count your hours.", disclaimer: "Not affiliated with 42.",
  dashboard: "Your logtime", since: "Since September 2026", refresh: "Refresh",
  timezone: "Calculation time zone", loading: "Loading…", fetching: "Fetching your sessions from 42…",
  reconnect: "Sign in with 42 again", retry: "Try again",
  tableCaption: "Monthly connection time in hours and minutes", month: "Month", connectionTime: "Connection time",
  currentMonth: "In progress", empty: "Tracking starts on 1 September 2026.",
  updated: "Calculated on", activeIncluded: " · Ongoing session included",
  calculationTitle: "How is it calculated?",
  calculationFirst: "Time logged on 42 computers is added up, then displayed in whole minutes. Sessions spanning two months are split using the selected time zone. Overlapping sessions are counted only once.",
  calculationSecond: "An ongoing session is counted up to the last refresh. Results depend on the history provided by 42. Choose your campus time zone to match its calendar months.",
  authErrors: {
    state: "This sign-in request has expired. Please try again.",
    denied: "Sign-in was cancelled. Authorize access to see your hours.",
    oauth: "Sign-in with 42 failed. Please try again in a moment.",
    oauth_credentials: "42 rejected the app credentials. The app UID and Secret need to be checked in the site configuration.",
    oauth_expired: "Your 42 authorization has expired or has already been used. Start again using the button below.",
    oauth_token: "Could not complete authorization with 42. Please try again in a moment.",
    oauth_profile: "42 authorization succeeded, but your profile could not be loaded. Please try again in a moment.",
    oauth_session: "Your 42 profile was loaded, but your session could not be created. Please try again in a moment.",
    oauth_blocked: "42’s API protection is currently blocking sign-in. Please try again later.",
  },
  apiErrors: {
    configuration: "42 sign-in is not configured yet.",
    expired: "Your session has expired. Sign in with 42 again.",
    timezone: "This time zone is not valid.",
    forbidden: "42 does not allow this app to read your sessions.",
    rate_limit: "The 42 API request limit has been reached. Please try again later.",
    history: "Could not fetch your complete history from 42. Please try again in a moment.",
    load: "Could not load your hours. Please try again.",
  },
};

const fr: typeof en = {
  description: "Tes heures de connexion à 42, mois par mois, depuis septembre 2026.",
  home: "42 Logtime, accueil", language: "Langue", logout: "Se déconnecter",
  headline: "Tes heures.", headlineSecond: "Mois par mois.",
  intro: "Tout ton logtime 42 depuis septembre 2026,", introSecond: "en heures et en minutes.",
  login: "Se connecter avec 42", loginNote: "Connecte-toi avec ton compte de l’Intra.",
  notConfigured: "La connexion 42 n’est pas encore configurée.",
  footer: "Un petit outil pour compter tes heures.", disclaimer: "Non affilié à 42.",
  dashboard: "Ton logtime", since: "Depuis septembre 2026", refresh: "Actualiser",
  timezone: "Fuseau du calcul", loading: "Chargement…", fetching: "Récupération de tes connexions auprès de 42…",
  reconnect: "Se reconnecter avec 42", retry: "Réessayer",
  tableCaption: "Temps de connexion mensuel en heures et minutes", month: "Mois", connectionTime: "Temps de connexion",
  currentMonth: "En cours", empty: "Le suivi commence le 1er septembre 2026.",
  updated: "Calculé le", activeIncluded: " · Connexion en cours incluse",
  calculationTitle: "Comment c’est calculé ?",
  calculationFirst: "Les durées des connexions aux postes 42 sont additionnées, puis affichées en minutes complètes. Une session à cheval sur deux mois est répartie selon le fuseau choisi. Les sessions qui se chevauchent ne sont comptées qu’une fois.",
  calculationSecond: "Une connexion en cours est comptée jusqu’à la dernière actualisation. Les résultats dépendent de l’historique fourni par 42. Choisis le fuseau de ton campus pour retrouver ses mois calendaires.",
  authErrors: {
    state: "Cette demande de connexion a expiré. Tu peux réessayer.",
    denied: "La connexion a été annulée. Autorise l’accès pour voir tes heures.",
    oauth: "La connexion à 42 n’a pas abouti. Réessaie dans un instant.",
    oauth_credentials: "42 refuse les identifiants de l’application. Son UID et son Secret doivent être vérifiés dans la configuration du site.",
    oauth_expired: "L’autorisation 42 a expiré ou a déjà été utilisée. Relance la connexion depuis le bouton ci-dessous.",
    oauth_token: "Impossible de finaliser l’autorisation auprès de 42. Réessaie dans un instant.",
    oauth_profile: "L’autorisation 42 a réussi, mais ton profil n’a pas pu être récupéré. Réessaie dans un instant.",
    oauth_session: "Ton profil 42 a été récupéré, mais la session n’a pas pu être créée. Réessaie dans un instant.",
    oauth_blocked: "La protection de l’API 42 bloque actuellement la connexion. Réessaie un peu plus tard.",
  },
  apiErrors: {
    configuration: "La connexion 42 n’est pas encore configurée.",
    expired: "Ta session a expiré. Reconnecte-toi avec 42.",
    timezone: "Ce fuseau horaire n’est pas valide.",
    forbidden: "42 ne permet pas à cette application de lire tes connexions.",
    rate_limit: "La limite de requêtes de l’API 42 est atteinte. Réessaie un peu plus tard.",
    history: "Impossible de récupérer l’historique complet auprès de 42. Réessaie dans un instant.",
    load: "Impossible de charger tes heures. Réessaie dans un instant.",
  },
};

export const messages = { en, fr };
export type ApiErrorCode = keyof typeof en.apiErrors;
