# CampusCove project rules

Each part of the project has its own `CLAUDE.md`: key files, rules, dated decisions, what never to do, references. It loads when you work in its folder.

| Part | File | Covers |
|---|---|---|
| Front | `front/CLAUDE.md` | Three.js gameplay, HUD, site UI, i18n, SEO, themes, performance tiers |
| Socket | `socket/CLAUDE.md` | Colyseus authority, timing, anti-cheat, voice, live events |
| Backend | `backend/CLAUDE.md` | Laravel API, money, items, migrations, feature tests |
| 3D | `map-src/CLAUDE.md` | Blender scripts, `make model`, characters, animals, budgets, sources of inspiration. Also covers `front/scripts/**` and `front/public/assets/**` |
| Deployment | `deploy/CLAUDE.md` | Docker, Caddy, Heroku, Vercel, CI, secrets. Also covers the compose files, the `Makefile`, `Dockerfile*`, `.github/` |

Rules that cross several parts stay in `.claude/rules/`. Files without a `paths:` header load in every session; the others load only when you work on a matching file.

| File | Loads | Covers |
|---|---|---|
| `global.md` | always | Code principles (KISS, YAGNI, DRY, SoC, SOLID, composition, idempotence, contracts...), product voice, git |
| `roadmap.md` | always | Approved work, its status and the product decisions behind it |
| `economy.md` | backend services, socket games | Coin sources and sinks, server-owned rewards, decided balance |
| `assets.md` | `front/scripts/**`, `front/public/assets/**` | Pointer to `map-src/CLAUDE.md` |
| `deploy.md` | compose files, `Makefile`, `Dockerfile*`, `.github/**`, `Procfile`, `vercel.json` | Pointer to `deploy/CLAUDE.md` |

When you start work that is on the roadmap, update its status in `roadmap.md` in the same change. When the user approves new work or takes a product decision, add it there.

When a decision constrains future work on a part (a technical choice, a thing never to do, a new reference or source of inspiration), add one line to that part's `CLAUDE.md` in the same change: the date, the decision and its reason. A rule lives in one place: the part file states the constraint, `roadmap.md` keeps the story and the status.
