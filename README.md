# 42 · Logtime

Une page pour se connecter avec 42 et voir son temps de connexion **depuis le mois de son choix jusqu’à aujourd’hui**, avec un total et le détail mensuel en heures et minutes. Septembre 2026 est sélectionné par défaut. Next.js, déployable directement sur Vercel, sans base de données.

L’interface est en anglais par défaut. Le bouton **EN / FR** traduit également les mois, dates et messages d’erreur ; le choix est conservé dans un cookie pendant un an, y compris après la déconnexion.

Le mois et l’année de départ se choisissent dans le tableau de bord. Le calcul commence au **1er du mois**, dans le fuseau sélectionné, et s’arrête à l’instant de la récupération. Le choix est mémorisé dans le navigateur. Les dates futures sont refusées ; le sélecteur accepte les années à partir de 1970, sans garantir que l’API 42 conserve tout cet historique.

Après connexion, le champ de recherche accepte le **login 42 exact** d’un autre utilisateur (avec ou sans `@`). Le total et le détail mensuel utilisent la période et le fuseau déjà choisis. **Mon logtime / My logtime** revient au compte connecté. Les recherches partent à la validation du formulaire ; les logins recherchés ne sont pas mémorisés après rechargement. Les erreurs d’utilisateur introuvable ou d’accès refusé sont affichées explicitement.

Sur ton propre logtime, chaque mois affiche ses **heures requises** (100 h par défaut) et un badge : vert s’il est atteint, rouge s’il ne l’est pas, neutre tant qu’il est en cours. Clique sur « / 100 h » pour modifier les heures requises d’un mois ; c’est la même valeur que dans le planning mensuel, conservée dans le navigateur pour ton compte. Depuis **octobre 2026**, les heures en plus d’un mois comptent pour le suivant, et ainsi de suite tant qu’il en reste ; un mois incomplet remet ce report à zéro, sans dette pour le mois d’après. Par exemple, avec 100 h requises : 130 h en octobre laissent 30 h pour novembre ; 80 h en novembre font 110 h, il reste 10 h pour décembre ; 95 h en décembre font 105 h, il reste 5 h ; 90 h en janvier font 95 h, il manque 5 h. Pour ce calcul, le logtime est toujours récupéré depuis octobre 2026, même si tu choisis un mois de départ plus tardif. Rien de tout cela n’apparaît sur le logtime d’un autre login.

## Configuration sur Vercel

1. Importe ce dépôt GitHub dans Vercel. Le framework **Next.js** est détecté automatiquement ; conserve les commandes par défaut. Utilise Node.js **22 ou 24**.
2. Dans l’[Intra 42 → Applications](https://profile.intra.42.fr/oauth/applications), crée une application OAuth avec le scope **public**. Enregistre cette URI de redirection, en remplaçant le domaine par celui de ton projet :

   ```text
   https://ton-projet.vercel.app/api/auth/callback
   ```

3. Dans Vercel → Settings → Environment Variables, ajoute ces quatre variables pour **Production** :

   | Variable | Valeur |
   | --- | --- |
   | `FORTY_TWO_CLIENT_ID` | L’UID de l’application 42 |
   | `FORTY_TWO_CLIENT_SECRET` | Le secret de l’application 42 |
   | `SESSION_SECRET` | Une chaîne aléatoire générée avec `openssl rand -hex 32` |
   | `APP_URL` | `https://ton-projet.vercel.app` (sans chemin) |

4. Redéploie, ouvre le domaine défini dans `APP_URL`, puis clique sur **Se connecter avec 42**. Chaque visiteur utilise son propre compte 42 ; il n’a pas besoin de sa propre clé API.

Les identifiants 42 ne doivent jamais avoir le préfixe `NEXT_PUBLIC_`. Ne les mets pas dans Git. Vercel doit être accessible aux visiteurs (vérifie Deployment Protection si nécessaire). Pour un autre domaine ou une Preview, configure son `APP_URL` et enregistre **exactement** son URL de callback dans l’application 42. Les cookies sont liés au domaine où la connexion commence : ouvre toujours l’URL configurée.

## En local

```bash
npm ci
cp .env.example .env.local
# Renseigner les variables dans .env.local.
# APP_URL=http://localhost:3000
npm run dev
```

Enregistre aussi `http://localhost:3000/api/auth/callback` dans l’application 42 pour les tests locaux. Sans configuration, la page s’affiche avec un message indiquant que la connexion n’est pas encore disponible.

## Ce que l’API permet

La [documentation officielle des locations](https://api.intra.42.fr/apidoc/2.0/locations/index.html) fournit `GET /v2/users/:user_id/locations`, avec `begin_at` et `end_at`, des filtres sur les connexions actives, des plages de dates et une pagination de 100 éléments maximum. L’identité vient de `/v2/me` après le [parcours OAuth 42](https://api.intra.42.fr/apidoc/guides/web_application_flow).

- Toutes les pages sont récupérées. Si une page échoue, l’application affiche une erreur au lieu d’un total incomplet.
- Les connexions terminées sont recherchées par date de **fin**, pour conserver celles commencées avant le mois choisi. Les connexions en cours sont aussi incluses.
- Les durées sont calculées à partir des timestamps, à la milliseconde, puis additionnées **avant** d’afficher le nombre de minutes complètes. Deux sessions de 40 secondes donnent 1 minute, pas zéro.
- Le total de la période est lui aussi arrondi après addition des durées exactes : il peut donc dépasser légèrement la somme des minutes mensuelles affichées.
- Les connexions qui traversent un mois sont réparties selon le fuseau choisi, changements d’heure compris. Les doublons et chevauchements sont fusionnés.
- Le fuseau du navigateur est sélectionné initialement. Choisis celui du campus si tu voyages.
- Les sessions actives sont comptées jusqu’à l’instant du calcul. **Actualiser** relance la récupération ; il n’y a pas de polling automatique.

Il s’agit du temps enregistré par les postes 42, pas d’une mesure du travail effectué. L’exactitude dépend des données que 42 fournit. Les résultats ne prétendent pas reproduire d’éventuelles règles de présence propres au campus.

L’API 42 documente une [limite par défaut de 2 requêtes/s et 1 200 requêtes/h par application](https://api.intra.42.fr/apidoc/guides/specification). Les appels sont espacés par instance serveur et les réponses 429 sont gérées. Plusieurs instances Vercel partagent néanmoins le quota 42 : à forte fréquentation, il faudra ajouter un cache partagé ou demander un quota supérieur.

## Session et vérifications

Les jetons sont chiffrés dans un cookie HttpOnly, Secure en HTTPS, SameSite=Lax. Le secret d’application reste sur le serveur. Le paramètre OAuth `state` est vérifié. L’API exige une session valide pour consulter son propre logtime ou rechercher un autre login ; chaque lecture utilise le jeton du visiteur et respecte les permissions renvoyées par 42. Les réponses ne contiennent que l’identité minimale et les durées agrégées, sans coordonnées, postes ni historique détaillé. Aucune réponse personnelle n’est mise en cache. À l’expiration d’une session, l’utilisateur se reconnecte. La déconnexion efface la session locale.

Lors d’une reconnexion, un jeton 42 ayant au plus deux minutes de validité est renouvelé une seule fois avec le `refresh_token` fourni. Ce renouvellement se fait avant de créer la session, pour éviter qu’une marge de sécurité de 30 secondes transforme un accès presque expiré en cookie immédiatement supprimé. Si le renouvellement manque, échoue ou donne encore un jeton trop court, une erreur explicite remplace le retour silencieux à l’accueil. Le refresh token n’est ni conservé dans la session ni envoyé au navigateur. Les logs de connexion contiennent uniquement des classifications, durées et tailles, sans jetons ni secrets.

```bash
npm test
npm run typecheck
npm run build
# Avec Google Chrome installé (utilise une API simulée) :
npm run test:browser
```

Les tests couvrent les limites de mois, changements d’heure, secondes cumulées, sessions en cours, chevauchements, pagination, erreurs de quota, chiffrement, OAuth et isolation entre utilisateurs. Les tests navigateur vérifient également le rendu mobile, le vrai formulaire de déconnexion et le parcours login → callback → cookie → tableau de bord, y compris avec un jeton presque expiré. Playwright charge une simulation de 42 uniquement dans son serveur local de test ; elle n’est pas activée en production. Une connexion avec de vraies clés 42 est nécessaire pour valider l’accès réel.

## Licence

MIT, voir [LICENSE](LICENSE).
