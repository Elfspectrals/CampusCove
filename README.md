# CampusCove

Docker. À la racine du repo. `make help` liste tout.

## Lancer

```bash
make up
```

| Service | URL |
|---|---|
| Front | http://localhost:5173 |
| API | http://localhost:8000/api/health |
| Socket | http://localhost:3000 |
| Postgres | `localhost:5432` · db `campus_cove` · user `postgres` · pass `secret` |

```bash
make down
make logs
make up-build
```

## Make

| Commande | Effet |
|---|---|
| `make migrate` | Migrations |
| `make seed` | Shop + housing |
| `make seed-shop` | Catalogue shop / wearables |
| `make seed-housing` | 10 maisons de la ville |
| `make collect-taxes` | Prélève les taxes des maisons, saisit les impayées |
| `make set-admin EMAIL=a@b.c` | Droits admin |
| `make set-money ACCOUNT=1 CURRENCY=coins SUM=2000` | Solde (id ou email) |
| `make fill-outfit ACCOUNT=1` | Starter wearables + outfit |
| `make test` | Tests backend |
| `make test-all` | Tous les tests avec leur couverture, puis un récapitulatif (voir [Tests](#tests)) |
| `make stripe-secret` | Secret webhook `whsec_…` de la Stripe CLI Docker |
| `make stripe-listen` / `stripe-logs` / `stripe-stop` | Relais des webhooks Stripe de test en arrière-plan : démarrer / suivre les logs / arrêter |
| `make gems-reconcile ORDER=<id>` | Resynchroniser une commande de gems avec Stripe |
| `make rebuild-socket` | Rebuild Colyseus (pas de volume) |
| `make assets-optimize` | Assets Blender → `front/public/assets` (+ collisions) |
| `make store-apply` | Branche le magasin Cove Home dans la ville (collisions + zone `retail_park` de `world.manifest.json`) |
| `make newnation-optimize` | Carte du showroom `/NewNation` |
| `make model "a single wooden lantern"` | Prompt → asset 3D IA (local uniquement) |
| `make texture "a wooden wall stained with blood" [TILE=2.0] [SIZE=1024] [CATEGORY=wood] [PARTS=wood,stains]` | Prompt → texture IA raccordable (mur, sol, plafond) dans `front/public/assets/textures/<key>/` + `categories.json`, découpée en types recolorables (local uniquement) |
| `make texture-parts` | Redécoupe en types recolorables (briques / joints…) toutes les textures et tous les décors |

`CURRENCY` : `coins` ou `premium`. Relog après `set-admin`.

## Tests

```bash
make up         # la stack doit tourner (API Laravel, base de test)
make test-all
```

`make test-all` lance les quatre suites l'une après l'autre. Chaque suite affiche ses tests et son résumé de couverture. Une suite qui échoue n'arrête pas les suivantes. À la fin, un tableau récapitule le résultat, le % de lignes couvertes, la durée et le rapport HTML de chaque suite. Le code de sortie vaut 1 si une suite a échoué ou n'a pas pu tourner.

| Suite | Outil | Couverture | Commande seule | Rapport HTML |
|---|---|---|---|---|
| Backend | PHPUnit (feature + unit) dans le conteneur `backend` | pcov | `make test-coverage` (`make test` sans couverture) | `backend/coverage/html/index.html` |
| Socket | Test runner de Node via `tsx` | c8 | `cd socket && npm run test:coverage` (`npm test` sans couverture) | `socket/coverage/index.html` |
| Front unitaire | Test runner de Node (`*.test.ts`) | c8 | `cd front && npm run test:coverage` (`npm run test:unit` sans couverture) | `front/coverage/unit/index.html` |
| Front e2e | Cypress (navigateur Electron, sans fenêtre) | istanbul | `make test-e2e` (`make test-e2e OPEN=1` ouvre la fenêtre Cypress) | `front/coverage/e2e/index.html` |

La couverture unitaire compte tous les fichiers `.ts` de `src/`, y compris ceux qu'aucun test ne charge (à 0 %). La couverture e2e ne compte que les fichiers que le navigateur a chargés pendant le parcours, fichiers `.vue` compris.

Sans `make up`, le backend et l'e2e sont marqués « Not run ». Le socket et le front unitaire tournent quand même.

`make test-coverage` lance PHPUnit sur une copie du backend dans le conteneur (`backend/docker/test-in-container.sh`). Sous Docker Desktop pour Windows, PHP ne liste qu'une partie des gros dossiers du montage : depuis `/var/www/html`, la couverture ne comptait que 131 fichiers de `app/` sur 218. La copie prend une dizaine de secondes, et les rapports sont recopiés dans `backend/coverage/`.

### Tests e2e (Cypress)

Les specs sont dans `front/cypress/e2e/` et visent la vraie stack :

| Spec | Parcours |
|---|---|
| `public.cy.ts` | Landing EN et `/fr`, page 404, redirection d'une page privée sans compte, style choisi gardé après un rechargement |
| `auth.cy.ts` | Inscription refusée sans consentements (sans appel API), inscription réelle jusqu'à `/home`, mauvais mot de passe, connexion puis déconnexion par le menu profil |
| `player.cy.ts` | Nom du joueur sur `/home`, `/login` renvoie vers `/home` une fois connecté, `/game` s'ouvre sur son écran de chargement |

`npm run test:e2e` (`front/cypress/run.mjs`) :

1. vérifie que l'API répond sur `localhost:8000` ;
2. inscrit deux joueurs jetables (`e2e…@campuscove.test`), que les specs lisent avec `cy.env()` : `account` reste connecté tout le run, `signInAccount` sert au test de connexion. Une connexion ferme toutes les autres sessions du compte, d'où ce deuxième joueur ;
3. démarre un serveur Vite en mode `e2e` sur le port **5174**, qui instrumente `src/` pour la couverture (le front de `make up` sur 5173 n'est pas touché) ;
4. lance Cypress, supprime les joueurs créés, écrit le rapport de couverture.

Les éléments visés par les tests portent un attribut `data-cy` : le garder quand on retouche une page, et en ajouter un pour un nouveau test plutôt que viser une classe ou un texte. Les inscriptions et connexions sont limitées à 10 par minute et par IP, et un run en fait environ 6 : attendre une minute avant de relancer, sinon l'API répond 429.

Le binaire de Cypress (environ 500 Mo, dans le cache de l'utilisateur) s'installe avec `make front-install`. L'e2e tourne sur la machine hôte, pas dans les conteneurs.

## Stripe — boutique de gems (facultatif)

Paiements simulés avec les cartes de test Stripe : **aucun argent n'est débité**. Les gems sont réellement crédités dans le portefeuille premium du jeu. Les clés de production sont refusées partout. Sans configuration Stripe, `make up` lance le jeu normalement ; seule la boutique de gems est désactivée (`GEMS_CHECKOUT_MODE=off` par défaut).

Rien à installer sur le PC : la Stripe CLI tourne dans Docker (service optionnel `stripe-cli`, profil `stripe`, jamais lancé par `make up`).

**Première configuration** (à la racine du dépôt) :

1. Dans le [Dashboard Stripe](https://dashboard.stripe.com/test/apikeys), en **environnement de test**, copier la clé secrète `sk_test_…`.
2. Compléter le `.env` **racine** (à côté de `docker-compose.yml`, ignoré par Git ; `backend/.env` ne suffit pas avec Docker) :

   ```dotenv
   GEMS_CHECKOUT_MODE=test
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_WEBHOOK_SECRET=
   ```

3. Obtenir le secret webhook de la CLI Docker et le coller dans `STRIPE_WEBHOOK_SECRET=` :

   ```bash
   make stripe-secret
   ```

4. Appliquer la configuration au backend : `make up` (recrée le backend avec les nouvelles variables ; `docker compose restart` ne relit pas le `.env`).
5. Démarrer le relais en arrière-plan : `make stripe-listen`, puis `make stripe-logs` doit afficher `Ready!` (Ctrl+C quitte les logs, pas le relais).
6. Ouvrir [localhost:5173/gems](http://localhost:5173/gems), choisir un pack et payer avec la carte fictive `4242 4242 4242 4242`, une date future (`12/34`) et le CVC `123`. Les gems arrivent dans le solde ; actualiser ne crédite pas une seconde fois.

**Lancements suivants** : `make up` puis `make stripe-listen`. `make stripe-stop` arrête le relais seul, `make down` arrête tout.

Sans `make` (PowerShell par exemple) : `docker compose --profile stripe run --rm --no-deps stripe-cli --print-secret`, `docker compose up -d`, `docker compose --profile stripe up -d stripe-cli`, `docker compose --profile stripe logs -f stripe-cli`, `docker compose --profile stripe stop stripe-cli`.

Détails, restriction aux administrateurs en production, remplacement du secret exposé et diagnostic : [docs/STRIPE.md](docs/STRIPE.md).

## Production

`docker-compose.prod.yml`. Seul Caddy publie des ports (80/443) : front buildé en statique, `/api` → PHP-FPM, `/ws` → Colyseus. Postgres, backend et socket restent sur le réseau interne. Tous les conteneurs tournent sans root.

```bash
cp .env.prod.example .env.prod   # puis remplir (make prod-key pour APP_KEY)
make prod-up                     # https://campuscove.localhost (certificat de la CA locale de Caddy)
make prod-ps
make prod-down
```

| Service | Rôle |
|---|---|
| `caddy` | HTTPS (Let's Encrypt avec un vrai `DOMAIN`), front, en-têtes de sécurité, proxy `/api` et `/ws` |
| `migrate` | Une fois par déploiement : migrations + `ShopSeeder` + `HousingUnitSeeder` |
| `backend` | PHP-FPM, `APP_DEBUG=false`, caches Laravel construits au démarrage |
| `scheduler` | `schedule:work` : taxes des maisons, purge RGPD, réconciliation des commandes de gems (démo Stripe) |
| `socket` | Colyseus, `world.manifest.json` embarqué dans l'image |
| `postgres` | Données (volume `postgres_data`), aucun port publié |

Sur Heroku, `backend/Procfile` fait la même chose : la phase `release` lance migrations + seeders avant chaque bascule. Le service `scheduler` est remplacé par l'add-on Heroku Scheduler (pas de dyno permanent) : `php artisan housing:collect-taxes` toutes les 10 minutes, `php artisan accounts:purge-inactive` tous les jours à 04:00 UTC. Le tableau de bord sécurité en ajoute un : `php artisan model:prune --model="App\Models\SecurityEvent" --model="App\Models\IpReputation"` tous les jours (purge à 30 jours), et `php artisan security:sync-cloudflare` toutes les 10 minutes une fois Cloudflare configuré. L'API a besoin de `APP_KEY`, `REALTIME_SHARED_SECRET` (identique sur l'app socket) et `REALTIME_INTERNAL_URL` (URL de l'app socket).

Sur un serveur : utilisateur `deploy` non admin, membre du groupe `docker`, SSH par clé, root désactivé. Depuis sa machine :

```bash
docker context create cc --docker "host=ssh://deploy@<ip-du-serveur>"
DOCKER_CONTEXT=cc make prod-up
```

## Organisation du code

| Dossier | Rôle |
|---|---|
| `front/src/api/` | Appels à l'API Laravel. `http.ts` = client unique (`apiRequest`), `session.ts` = token, utilisateur et cache du portefeuille |
| `front/src/views/` | Pages (une par route). `GameView.vue` ne fait qu'assembler les composables du jeu |
| `front/src/composables/game/` | Logique du jeu `/game` : mouvement, temps réel (`useGameRealtime` + `useRemoteAvatars`), cibles d'interaction, environnement, maisons, inventaire, placement de meubles |
| `front/src/game/` | Code Three.js sans Vue : scène (`gameScene.ts`), environnements, `collision/` (Rapier), `placement/` (physique + fantôme), `town/` (maisons, bâtiments, pêche, terrain), `newNation/` (showroom) |
| `socket/` | Serveur Colyseus : `server.ts` (démarrage) + `src/` (`CityRoom`, intérieurs, joueurs, appels backend) |
| `backend/app/Console/Commands/` | Commandes Artisan (`setAdmin`, `setMoney`, `fillOutfit`, `housing:*`) |

Éditeur de niveau, boutiques du mall et zones du monde ouvert (`/admin/editor`) : mode d'emploi dans [docs/MALL_EDITOR.md](docs/MALL_EDITOR.md).

Garde-fous : `cd front && npx knip` (code / exports morts), `make typecheck`, `make test-all`.

## Assets 3D (Blender)

Tous les assets du jeu sont construits dans Blender (via le MCP Blender) par les scripts Python de `map-src/CampusCove/` (seules les sorties `out/` sont ignorées par git), en low-poly texturé :

| Dossier `front/public/assets/` | Contenu |
|---|---|
| `skins/<clé>/` | 8 skins : `campus_classic` (gratuit, par défaut), `street_runner`, `scholar`, `explorer`, `night_owl` (low-poly statiques) + 3 skins premium semi-réalistes riggés avec clips `Idle`/`Walk`/`Run` : `neon_ronin`, `street_luxe`, `astral_oracle` (sources Blender dans `front/scripts/skins/`) (`model.glb`, `preview.png`) |
| `decor/<clé>/` | 50 meubles / objets de déco (`model.glb`, `preview.png`) : les 5 d'origine (`wooden_chair`, `dining_table`, `floor_lamp`, `potted_plant`, `bookshelf`, `build_decor.py`) + la gamme Cove Home (45 pièces, `build_furniture.py`, liste `FURNITURE`) |
| `store/` | Magasin de meubles **Cove Home** (style IKEA) au bout est de la place du quartier d'affaires : `cove_home/` (`exterior.glb`, `interior.glb`, collisions, `interior.layout.json` = 9 rayons + 50 présentoirs avec code boutique et position de l'étiquette prix), `park/` (parvis, haies, totem, `park.layout.json`) |
| `store/mall/`, `store/{northline,hearth_hollow,greencart}/` | **Cove Parkview Mall**, le centre commercial à l'ouest de la clinique (`mall.glb`, `mall.collision.json`, `mall.layout.json` = plazas, 124 cellules avec catégorie et statut, niveaux et escalators) et ses trois enseignes ouvertes : Northline (vêtements), Hearth & Hollow (déco), GreenCart (supermarché), puis en cellule Crispin's Hardware (bricolage), Candy Cloud (bonbons) et Summit Sports (sport). Accès par la porte nord-ouest de la haie et son avenue. Voir `docs/MALL.md` et `docs/ASSETS_STYLE_GUIDE.md` §13 |
| `houses/house_01…10/` | 10 maisons : `exterior.glb`, `interior.glb` (un intérieur par maison), `interior.collision.json`, `preview.png` |
| `work/<clé>/` | Quartier d'affaires : `tech_hub` (dev), `boutique` (commerce), `cafe` (resto) — `exterior.glb`, `interior.glb`, collisions, `interior.layout.json` (postes de travail), `preview.png` ; `work/district/` = décor du quartier. Voir `docs/ASSETS_STYLE_GUIDE.md` §8 |
| `town/` | La mini-ville (`town.glb`, `town.collision.json`, `town.layout.json` : spawn, position et porte de chaque maison) |
| `showroom/` | Carte de `/NewNation` |

Le code y accède via le catalogue central `front/src/game/assets/catalog.ts` ; les clés et codes boutique correspondent aux seeders (`ShopSeeder`, `HousingUnitSeeder`, `StarterCosmeticGrantService`).

Reconstruire : lancer `build_skins.py`, `build_decor.py`, `build_furniture.py`, `build_houses.py`, `build_town.py`, puis `build_store.py` et `build_store_ext.py` dans Blender (le magasin lit `out/decor/furniture.manifest.json`, écrit par `build_furniture.py`), puis :

```bash
make assets-optimize      # compression Draco/WebP + collisions (COL_* → *.collision.json)
make store-apply          # magasin Cove Home → town.collision.json + world.manifest.json
cd front && node scripts/apply-mall.mjs   # centre commercial → zone `mall` de world.manifest.json
make newnation-optimize   # carte New Nation
make seed-shop            # les 50 meubles (codes decor_*) dans le catalogue
```

**Acheter des meubles** : il n'y a plus de boutique web pour les meubles (onglet retiré de la nav, `/shop` redirige vers les skins). On les achète dans `/game` en entrant dans **Cove Home** : parcours fléché au sol (salon → chambre → cuisine → bureau → enfants → salle de bain → rangement → plantes → extérieur → caisses), chaque meuble est exposé avec son étiquette prix ; viser un meuble affiche sa fiche, clic gauche (ou `I`) pour l'acheter. Les modèles exposés sont les mêmes `decor/<clé>/model.glb` que ceux posés dans les maisons (`useFurnitureStore`).

- **`/game`** : la mini-ville avec l'hôtel de ville au centre ; les 10 maisons sont les logements achetables / louables (`housing_units.model_key`). Le magasin Cove Home est au bout est de la place du quartier d'affaires : on y entre à pied par sa porte publique (bâtiment `store` de la zone `retail_park` du manifeste).
- **`/NewNation`** : showroom 3D des articles de la boutique + 4 maisons témoins visitables (Maple Cottage, Mint Villa, Neon Loft, Terracotta Casa). Mode marche (WASD, glisser ou Q/E pour tourner, N/B pour changer de maison) et mini-carte cliquable.
