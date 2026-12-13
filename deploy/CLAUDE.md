# Deployment (Docker, Caddy, Heroku, Vercel)

This file covers `deploy/`, `docker/`, `docker-compose*.yml`, the `Makefile`, every `Dockerfile*`, `.github/`, `backend/Procfile`, `backend/apache_app.conf`, `front/vercel.json` and `.env.prod.example`.

## Three environments

| Environment | What runs | Entry |
|---|---|---|
| Local dev | `docker-compose.yml`: front 5173, API 8000, socket 3000, PostgreSQL 5432, a test database, LiveKit 7880, optional Stripe CLI | `make up` |
| Hosted production | Front on Vercel, API and socket on Heroku, Heroku Scheduler for the timed commands | `front/vercel.json`, `backend/Procfile` |
| Self-hosted production | `docker-compose.prod.yml`: Caddy, migrate, backend (PHP-FPM), scheduler, socket, PostgreSQL | `make prod-up` |
| Swarm release | `deploy/stack.yml`: the same services from the release's GHCR images, rolling update with rollback | tag `vX.Y.Z` (`.github/workflows/release.yml`) |

## Key files

| Path | Role |
|---|---|
| `deploy/Caddyfile` | The only public entry of the self-hosted stack: HTTPS, static front, security headers, `/api` to PHP-FPM, `/ws` to Colyseus, `/ws/internal` closed |
| `docker-compose.prod.yml`, `.env.prod.example` | Self-hosted services and their variables |
| `front/vercel.json` | App shell rewrites, redirects, security headers and `noindex` on Vercel |
| `backend/Procfile`, `backend/apache_app.conf` | Heroku web process and release step |
| `backend/Dockerfile.prod`, `socket/Dockerfile.prod`, `front/Dockerfile.prod` | Production images |
| `docker-compose.yml`, `docker/stripe-cli/listen.sh` | Dev stack; Stripe test webhook relay (profile `stripe`) |
| `Makefile` | Every command; `make help` lists them |
| `.github/workflows/release.yml`, `deploy/stack.yml`, `deploy/release.sh`, `deploy/load-env.sh`, `deploy/wait-rollout.sh` | Release pipeline: tag, tests, images on GHCR, SSH to the Swarm manager, stack deploy, rollback; setup in `README.md` |
| `.github/workflows/trivy.yml` | Vulnerability scan on push to `main` and every day, sent to the security dashboard |
| `front/scripts/share-local.mjs` | `make share-local`: a public link to the local stack for playtesters |

## Decisions

- **Both production paths stay maintained (2026-12-07).** A deployment change is made for Heroku and Vercel and for the self-hosted stack in the same change. The pairs to keep equal:
  - App shell routes and the `noindex` list: `front/vercel.json` and `deploy/Caddyfile`.
  - Security headers: `front/vercel.json` and `deploy/Caddyfile`.
  - Release step (migrations, `ShopSeeder`, `HousingUnitSeeder`): `backend/Procfile` and the `migrate` service.
  - Timed commands: the `scheduler` service (`schedule:work`) and Heroku Scheduler.
  - Variables: `.env.prod.example` and the Heroku config of each app.
- **Only Caddy publishes ports (80 and 443).** PostgreSQL, the backend and the socket stay on the internal network. Every container runs without root.
- **`/ws/internal` is never reachable from the internet.** It carries the Laravel to socket notifications.
- **One shared secret.** `REALTIME_SHARED_SECRET` is the same on the API and the socket. On Heroku the API also needs `REALTIME_INTERNAL_URL`.
- **The socket needs the world manifest.** Hosted: `WORLD_MANIFEST_URL` points to the front's `/assets/world.manifest.json`. Self-hosted: the manifest is embedded in the image. Without it the realtime server does not start.
- **Heroku Scheduler jobs.** `housing:collect-taxes` every 10 minutes, `accounts:purge-inactive` every day at 04:00 UTC, `model:prune` for `SecurityEvent` and `IpReputation` every day, `security:sync-cloudflare` every 10 minutes once Cloudflare is set up.
- **Voice needs a server with UDP (2026-11-12).** LiveKit is self-hosted: Docker in dev, a VPS with UDP and TURN in production. Heroku has no UDP. Still to do. Contract: `docs/VOICE.md`.
- **Cloudflare goes in front of the API and the socket (2026-11-04).** Bans are pushed to Cloudflare IP Access Rules. The code works with and without Cloudflare (`CLOUDFLARE_ENFORCE_ORIGIN`) until a domain is live.
- **Gems use Stripe test mode only.** `GEMS_CHECKOUT_MODE=off` by default; production keys are refused. The Stripe CLI runs in Docker and is never started by `make up`. Details: `docs/STRIPE.md`.
- **Caching.** Hashed `.js`, `.css` and `.wasm` files are immutable for a year; HTML and app routes are `no-cache`.
- **Server access.** A non-admin `deploy` user in the `docker` group, SSH by key, root login off. Deploy from a Docker context over SSH.
- **GitHub Actions are pinned by commit SHA.**
- **A release is a Git tag (2026-12-13).** `vX.Y.Z` tests, pushes `backend`, `socket` and `caddy` images tagged with that version to GHCR and deploys them to Docker Swarm; no `latest` tag. Each service gets only its secrets: the env file per release for backend and scheduler, its three keys for the socket, a fixed `campuscove_db_password` for PostgreSQL, nothing for Caddy. A failed rollout puts the whole stack back on the previous release (`deploy/release.sh`); migrations are not undone, so a release must keep the previous one working. The `swarm-production` environment only accepts `v*` tags, and the `Release tags` ruleset keeps `v*` tags admin-only and immutable. `deploy/stack.yml` mirrors the services of `docker-compose.prod.yml`: a service or a non-secret variable changed in one is changed in the other.
- **Private routes stay `noindex`** and share the app shell (`/login`, `/home`, `/game`, `/admin/*`, `/dev/*`, `/gems/*`...).

## Never do

- Never commit or print `.env`, `.env.prod` or any secret. Only `.env.example` and `.env.prod.example` are tracked.
- Never publish a port from a container other than Caddy.
- Never run a production container as root.
- Never use a live Stripe key.
- Never change one production path and leave the other behind.
- Never expose `/ws/internal` or a `realtime` route to the browser.
- Never deploy the socket without its world manifest.
- Never use `docker compose restart` to apply a changed `.env`: it does not read the file again. Use `make up`.
- Never fix a deploy by editing an old migration.
- Never add a build tool or a hosting service without asking.

## Dev stack notes

- `make rebuild-socket` after a socket change: its container has no source volume.
- `make up` gives LiveKit this machine's network address, so voice works from another PC on the same network. `make share-local` reaches LiveKit through the page (`/livekit` proxy) over HTTPS.
- `make playtest-accounts` creates or resets the two local playtest accounts.
- `make prod-up` with `DOMAIN=campuscove.localhost` serves `https://campuscove.localhost` with Caddy's local certificate authority; a real domain gets Let's Encrypt.

## Docs, agents

- `README.md` (Production), `docs/STRIPE.md`, `docs/RGPD.md`, `docs/VOICE.md`.
- Agent: `red-team` for anything that touches auth, billing, headers or the network edge.
