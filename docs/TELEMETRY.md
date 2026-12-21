# Télémétrie — suivi des erreurs (GlitchTip) et mesure d'audience (Umami)

Deux outils auto-hébergés, en local pour l'instant (profil Docker `telemetry`) :

| Outil | Rôle | Reçoit de | Consentement |
|---|---|---|---|
| **GlitchTip** 6.2 (protocole Sentry) | Erreurs et performances | front (`@sentry/vue`), API (`sentry/sentry-laravel`), serveur de jeu (`@sentry/node`) | Non : intérêt légitime, rien n'est écrit dans le navigateur, aucune donnée identifiante |
| **Umami** 3.2 | Pages vues et étapes du parcours joueur | front uniquement | Oui : chargé seulement après « Tout accepter » ou la case « Mesure d'audience » |

Chaque SDK est **éteint tant que son DSN (ou l'id du site Umami) est vide** : sans configuration, rien ne change pour le jeu.

## 1. Lancer en local

```bash
make telemetry-up      # la stack du jeu + GlitchTip (localhost:8010) + Umami (localhost:3010)
make telemetry-logs    # journaux de GlitchTip et Umami
make telemetry-down    # arrête GlitchTip et Umami seuls ; make down arrête tout
```

Trois conteneurs de plus : `glitchtip` (web et worker dans un seul conteneur, tâches en file dans PostgreSQL, pas de Redis), `umami` et `telemetry-postgres` (bases `glitchtip` et `umami`, volume `telemetry_postgres_data`). Ports modifiables : `GLITCHTIP_PORT`, `UMAMI_PORT` dans le `.env` racine.

### Première configuration

1. **GlitchTip** — ouvrir http://localhost:8010, créer un compte (le premier inscrit administre l'instance), une organisation, puis **trois projets** : `campuscove-front` (Vue), `campuscove-api` (Laravel), `campuscove-socket` (Node). Copier le DSN de chacun (*Settings → Client Keys*).
2. **Umami** — ouvrir http://localhost:3010, se connecter avec `admin` / `umami` puis **changer ce mot de passe**, ajouter un site (domaine `localhost`) et copier son *Website ID*.
3. Compléter le `.env` **racine** (ignoré par Git) :

   ```dotenv
   # DSN du navigateur : tel que GlitchTip l'affiche
   FRONT_SENTRY_DSN=http://<clé>@localhost:8010/1
   # DSN des serveurs : même clé, mais glitchtip:8000 (le réseau Docker), pas localhost:8010
   BACKEND_SENTRY_DSN=http://<clé>@glitchtip:8000/2
   SOCKET_SENTRY_DSN=http://<clé>@glitchtip:8000/3
   UMAMI_WEBSITE_ID=<uuid>
   # facultatif : part des requêtes tracées (1.0 en local par défaut)
   SENTRY_TRACES_SAMPLE_RATE=1.0
   ```

4. `make telemetry-up` (reconstruit les images et recrée les conteneurs avec les nouvelles variables ; `docker compose restart` ne relit pas le `.env`). Au démarrage, le conteneur de l'API recopie les variables `SENTRY_*` dans `backend/.env` : `php artisan serve` ne transmet pas l'environnement du conteneur au serveur web. Ouvrir http://localhost:5173 : le bandeau de consentement apparaît dès que `UMAMI_WEBSITE_ID` est renseigné.

Un bloqueur de publicités peut bloquer le script Umami ou le chunk Sentry : le site fonctionne alors sans mesure, c'est voulu.

## 2. Ce qui est envoyé

### Erreurs et performances (GlitchTip)

| Partie | Erreurs | Performances |
|---|---|---|
| Front (`front/src/telemetry/errorMonitoring.ts`) | Erreurs Vue et JavaScript, réponses 5xx de l'API (`httpClientIntegration`) | Chargements de page et navigations (Vue Router), transaction **`game.boot`** : durée de chaque étape du chargement de `/game` (`boot.character_ms`, `boot.world_ms`, `boot.decor_ms`, `boot.server_ms`) et niveau graphique (`graphics.quality`) |
| API (`backend/config/sentry.php`) | Exceptions non gérées (`Integration::handles`) | Requêtes HTTP, requêtes SQL **sans leurs valeurs**, appels HTTP sortants ; la trace du front se prolonge dans l'API (en-têtes `sentry-trace` / `baggage`, envoyés à l'API seulement) |
| Serveur de jeu (`socket/src/instrument.ts`) | Exceptions non gérées, rejets de promesse non gérés (le serveur s'arrête toujours, comme sans Sentry), **chaque `console.warn` et `console.error`** : les handlers journalisent déjà chaque action échouée ainsi (`[market] action failed: …`) | — |

Le SDK du front est un chunk séparé, chargé seulement quand `VITE_SENTRY_DSN` est défini : sans DSN, le bundle n'en contient rien. Les refus métier de l'API (`ApiRejectedException` et ses sous-classes : pas assez d'argent, maison prise…) ne sont **pas** des erreurs : ils restent hors de GlitchTip (`ignore_exceptions`). Côté socket, les messages console qui ne diffèrent que par un nombre forment un seul ticket (`fetch 12/30 failed` et `fetch 13/30 failed`).

Les rapports sont supprimés après **30 jours** (`GLITCHTIP_MAX_EVENT_LIFE_DAYS`).

### Audience (Umami)

- Pages vues, envoyées par le routeur avec **le chemin seul** (`data-auto-track="false"` : le script ne suit rien de lui-même).
- Étapes du parcours (`front/src/telemetry/audience.ts`, typées) :

| Événement | Données | Où |
|---|---|---|
| `sign_up` | `invited` (avec un code de parrainage) | `RegisterView.vue` |
| `character_created` | — | `GameCharacterCreator.vue` (mode création seulement) |
| `game_ready` | `boot_ms`, `quality` | `useBootProgress.ts` |
| `gem_checkout_start` | `pack` | `GemShopView.vue` |

Umami ne dépose aucun cookie et ne conserve pas l'adresse IP ; il en déduit le pays. Chaque envoi revérifie le consentement (`hasConsented`) : un retrait arrête la mesure immédiatement, sans recharger la page.

## 3. Contrat de confidentialité (les trois parties)

Les trois filtres appliquent la même règle et sont testés :

| Règle | Front `telemetry/scrub.ts` | Socket `src/telemetryScrub.ts` | API `App\Support\TelemetryScrubber` |
|---|---|---|---|
| Aucun utilisateur (id, e-mail, IP) | ✓ | ✓ | ✓ + `data_collection.user_info: false` |
| Toute URL coupée à `?` ou `#` (jeton de réinitialisation, code de parrainage, `session_id` Stripe) | ✓ (+ attributs `query.*` du routeur) | ✓ | ✓ + `url_query_params: off` |
| Aucun cookie, aucun corps de requête | ✓ | ✓ (le jeton de connexion est dans le corps) | ✓ + `http_bodies: []` |
| En-têtes | sans paramètres d'URL | aucun | liste blanche : `Accept`, `Accept-Language`, `Content-Length`, `Content-Type`, `Host`, `Origin`, `User-Agent` (donc jamais `Authorization`, `X-Realtime-Secret`, `X-Origin-Secret`, `X-Realtime-Client-Ip`, `CF-Connecting-IP`) |
| Arguments de fonction dans la pile d'appels | — | — | supprimés (`stack_frame_variables: false` + filtre) |
| Arguments des commandes Artisan | — | — | supprimés (`set-admin` reçoit un e-mail) |

Les lignes de chat ne sont jamais journalisées, donc jamais envoyées. Le texte saisi dans les formulaires n'est pas lu par le SDK.

**Vérifié le 2026-12-17** sur la stack locale : requêtes envoyées avec de faux secrets (en-têtes `Authorization` et `X-Realtime-Secret`, paramètre `?token=`, jeton de connexion au serveur de jeu, mot de passe passé en argument), puis recherche dans tout `pg_dump` de la base GlitchTip : aucune occurrence.

Les tests PHPUnit n'envoient rien (`phpunit.xml` vide `SENTRY_LARAVEL_DSN`) : sans cela, chaque exception de test partait dans GlitchTip, arguments de fonction compris.

## 4. Tests

- Front : `src/telemetry/scrub.test.ts` (`npm run test:unit`).
- Socket : `src/telemetryScrub.test.ts` (`npm test`).
- API : `tests/Feature/TelemetryScrubberTest.php` (`make test`).

## 5. Avant la production (pas fait)

Les deux chemins de production restent à faire ensemble (`deploy/CLAUDE.md`) :

- Héberger GlitchTip et Umami (VPS ou conteneurs derrière Caddy, sous-domaines HTTPS) ; décider où pour le chemin Vercel/Heroku.
- Ajouter leurs origines à `connect-src` / `script-src` des en-têtes de sécurité, dans `deploy/Caddyfile` **et** `front/vercel.json`.
- Variables : `VITE_SENTRY_DSN`, `VITE_SENTRY_ENVIRONMENT=production`, `VITE_SENTRY_TRACES_SAMPLE_RATE` (0.1 conseillé), `VITE_UMAMI_SCRIPT_URL`, `VITE_UMAMI_WEBSITE_ID` au build du front ; `SENTRY_LARAVEL_DSN`, `SENTRY_TRACES_SAMPLE_RATE` sur l'API ; `SENTRY_DSN` sur le socket ; dans `.env.prod.example` et la config Heroku.
- Purge Umami à **25 mois** (annoncée dans la politique de confidentialité ; Umami ne la fait pas seul).
- Monter `SITE.legalVersion` et `AuthController::TERMS_VERSION` : la politique de confidentialité a changé (`docs/RGPD.md` §2).
- Mot de passe Umami changé, inscription GlitchTip fermée après le premier compte.
