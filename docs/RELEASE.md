# Release pipeline (GitHub Actions → GHCR → Docker Swarm)

A Git tag `vX.Y.Z` puts that version in production, with no manual step:

```
tag v1.4.0 → tests → 3 images :v1.4.0 on GHCR → SSH to the Swarm manager
          → versioned secret + stack deploy → rolling update → OK, or rollback to the previous release
```

| File | Role |
|---|---|
| `.github/workflows/release.yml` | The pipeline: `test`, `build` (matrix of three images), `deploy` |
| `deploy/stack.yml` | The Swarm stack: same services as `docker-compose.prod.yml`, images from GHCR, rolling update with automatic rollback |
| `deploy/load-env.sh` | Entrypoint wrapper: loads the release's env secret, then runs the container's command |
| `deploy/wait-rollout.sh` | Run on the manager after the deploy: fails the job if Swarm rolled back |

## 1. Trigger

- `push` of a tag `v*`. The version must look like `v1.4.0`, or the job stops.
- `workflow_dispatch` with an existing version: deploys that release again without rebuilding it (manual rollback, see 6).
- One release at a time (`concurrency: release`).

## 2. Tests and validation

Job `test`, before anything is built:

- backend: `php artisan test` (PHP 8.3, PostgreSQL 16 as a service container, the `phpunit.xml` database);
- socket: `npm test`;
- front: `npm run test:unit`.

A failing test stops the release: no image is pushed and nothing is deployed. Building the images also builds the front (`npm run build` in `front/Dockerfile.prod`), which fails on a type or bundle error.

## 3. Versioned images

The `build` job builds the three `Dockerfile.prod` and tags each one with the Git tag only:

```
ghcr.io/<owner>/<repo>/backend:v1.4.0   PHP-FPM (also runs migrate and the scheduler)
ghcr.io/<owner>/<repo>/socket:v1.4.0    Colyseus, with the world manifest of the same commit
ghcr.io/<owner>/<repo>/caddy:v1.4.0     built front + Caddyfile, the only public entry
```

No `latest` tag: a version names one image forever, so going back to it gives back the same code.

## 4. Registry

GitHub Container Registry, logged in with the job's `GITHUB_TOKEN` (`packages: write` for the build only). The deploy job checks that the three images of the version exist before it touches the server.

## 5. Automatic deployment

Job `deploy` (GitHub environment `production`):

1. writes the SSH key and the `known_hosts` from the secrets;
2. creates the Docker secret `campuscove_env_<version>` on the manager from `ENV_FILE_CONTENT`, unless it already exists (a rerun changes nothing);
3. copies `stack.yml`, `load-env.sh` and `wait-rollout.sh` to `~/campuscove/<version>/`;
4. logs the manager in to GHCR and runs `docker stack deploy --with-registry-auth -c stack.yml campuscove` with `IMAGE_PREFIX` and `VERSION`;
5. runs `wait-rollout.sh`: the job fails if a service is rolled back, paused, or still updating after 5 minutes;
6. logs the manager out of GHCR.

Rolling update per service (`deploy/stack.yml`):

| Service | Replicas | Update | Why |
|---|---|---|---|
| caddy | 1 | stop-first | binds 80/443 in host mode (keeps the visitor's IP); two cannot hold the port |
| backend | 2 | start-first | stateless (sessions and cache in PostgreSQL), no downtime |
| socket | 1 | start-first | live game state is in memory |
| scheduler | 1 | stop-first | a timed command must never run twice |
| migrate | 1 | runs once | `restart_policy: on-failure`, stays completed |
| postgres | 1 | stop-first | data volume on the manager (`node.role == manager`) |

`monitor: 30s` and `failure_action: rollback` on every service: a task that exits or fails its healthcheck in the 30 s after it starts sends the whole service back to the previous release.

## 6. Secrets and variables

Nothing secret is in Git or in the images.

| GitHub | Kind | Content |
|---|---|---|
| `ENV_FILE_CONTENT` | secret | The whole production env file, same keys as `.env.prod.example` (values shell-safe: quote anything with a space) |
| `SSH_PRIVATE_KEY` | secret | Private key of the `deploy` user on the manager (ed25519) |
| `SSH_KNOWN_HOSTS` | secret | `ssh-keyscan <manager>` output, checked by hand once |
| `MANAGER_HOST` | variable | Host name or IP of the Swarm manager |
| `DEPLOY_USER` | variable | SSH user, `deploy` when unset |
| `DOMAIN` | variable | Public host name, baked into the front (sitemap, canonical URLs); same value as `DOMAIN` in `ENV_FILE_CONTENT` |

On the server the env file is a Docker secret, mounted at `/run/secrets/app_env` (memory only, never in `docker inspect`). `load-env.sh` exports it and derives what `docker-compose.prod.yml` derives (`APP_URL`, `DB_PASSWORD`...). A Docker secret cannot change, so each release gets its own (`campuscove_env_v1.4.0`): changing a secret means tagging a new release, and a rollback brings back the image **and** the secret of the previous release.

## 7. Rollback

- **Automatic**, during the deploy: Swarm's `failure_action: rollback` puts back the previous image and secret; `wait-rollout.sh` then fails the job, so the failed release shows red in GitHub.
- **By hand**, after a release that deployed fine but behaves badly: Actions → Release → Run workflow → version `v1.3.0`. Tests and build are skipped, the existing images and secret of `v1.3.0` are deployed again.
- A migration is not undone by a rollback. A release that changes the schema must keep the previous release working (add columns, do not drop them in the same release).

## 8. First setup of the server

On a Linux host with Docker:

```sh
docker swarm init
sudo adduser --disabled-password deploy && sudo usermod -aG docker deploy
# put the public key matching SSH_PRIVATE_KEY in ~deploy/.ssh/authorized_keys
```

Open 80/tcp, 443/tcp and 443/udp. Then fill the secrets and variables above in the repository settings (environment `production`) and push a tag:

```sh
git tag v1.0.0 && git push origin v1.0.0
```

The stack's volumes are `campuscove_*`; they are not the volumes of `make prod-up` (`campuscove-prod_*`). Moving an existing database means a `pg_dump` and a restore.

## Known limits

- The manager is logged in to GHCR with the job's token, which expires when the job ends. On one node that is enough (the images are already pulled). With several nodes, make the packages public or use a token with `read:packages`.
- Old `campuscove_env_*` secrets and `~/campuscove/<version>` folders are kept, so any release can be deployed again. Remove the old ones by hand.
- `migrate` and the backend start at the same time: the new backend can serve a few seconds before the migration ends.
