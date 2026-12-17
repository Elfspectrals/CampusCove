# Backend (Laravel 12, PHP 8.2, PostgreSQL)

Laravel owns persistent truth: money, items, ownership, counters, badges. Cross-layer money rules are in `.claude/rules/economy.md`; product decisions and their status are in `.claude/rules/roadmap.md`.

## Key files

| Path | Role |
|---|---|
| `routes/api.php` | Every route. The `realtime` middleware group (`EnsureRealtimeServer`, alias in `bootstrap/app.php`) holds the routes only the socket may call |
| `app/Services/*Service.php` | Business logic, one responsibility per service |
| `app/Services/CoinRewardService.php` | The only way to pay a reward |
| `app/Services/BankService.php`, `TradeService.php` | Cash and bank wallets, trades, the 72 h giver rule (`TradeService::MIN_GIVER_AGE_HOURS`) |
| `app/Http/Controllers/` | Validate input, call one service |
| `app/Support/` | Catalogues and schedules shared by services (`FoodCatalog`, `TaskCatalog`, `GemPackCatalog`, `MarketSchedule`, `SaleCurve`) |
| `app/Console/Commands/` | Scheduled and admin commands (house taxes, market close, account purge, Cloudflare ban sync, `set-admin`, `set-money`) |
| `database/seeders/` | `ShopSeeder` and `HousingUnitSeeder` run at every deploy; `PlaytestAccountSeeder` makes the two local playtest accounts |
| `tests/Feature/`, `phpunit.xml` | Feature tests on PostgreSQL, database `campus_cove_test` |
| `docs/DATA_MODEL.md` | Tables and relations |

## Rules

- Use the `backend-game-data` skill for any new item, shop entry, reward, housing rule or game endpoint.
- Business logic lives in `app/Services/*Service.php`; controllers validate input and call one service. Constants that the socket or front must match are documented in the matching `docs/*.md` contract.
- Routes only the socket may call go in the `realtime` middleware group of `routes/api.php`. Never expose a reward or state change to the browser directly.
- Money and inventory changes run inside one DB transaction and write the ledger; never update a balance by hand.
- Schema changes are new migrations, never edits to an old one. Update `docs/DATA_MODEL.md` when a table or relation changes.
- Every new endpoint or rule gets a feature test in `tests/Feature/`.

## Decisions

Each line is a standing constraint. The full story and status are in `roadmap.md` under the named section.

- **Ledger only.** Every coin movement is a `wallet_ledger` row tied to a `transactions` row. No balance column (`economy.md`).
- **Cash and bank (2026-11-11).** Jobs pay cash, shops take cash, trades move cash. Housing, tax, hospital and hangover bills come from the bank. Welcome bonus and referrals go to the bank. Roadmap: Names, chat, cash and bank.
- **Housing tax from the bank only (2026-11-12).** Too little in the bank loses the house, even with cash in hand. Keeping rent in the bank is the player's job.
- **72 h account age to give.** An account younger than 72 h cannot give in a trade or transfer, claim a market stall, buy at the market, bid at the auction, pick a lock or be burgled, and drops no cash bag. Reason: the welcome bonus must not be funnelled through alt accounts.
- **Destroyed coins are the sinks.** Fines, jail tax, auction price, gear loans and the 5 % market tax are destroyed, never paid to a player. An officer's bounty never comes from a fine.
- **Idempotent by key.** Admin grants carry a ref, a market purchase retried buys once, a cash bag is a ledger-backed row picked up once under a lock.
- **Gem items are untouchable.** Items bought with gems are never lost at death, stolen, stored by a burglar or given by an admin. Premium skins are never sold for coins.
- **Counters belong to Laravel (2026-11-13).** `ActionCounterService` bumps a counter inside the transaction of the real action and fires `CounterBumped`. The tutorial reads the same counters. Roadmap: Tasks and rewards.
- **One badge table.** `account_badges` holds granted badges; task badges are derived from `account_task_tiers` by `BadgeService::badges()`, never copied.
- **Task rewards are never coins (2026-11-13).** Decor, cosmetics and badges, bound to the account.
- **House tax (2026-11-12, 2026-11-13).** 5 % of the price per 24 h, no `tax_coins` override for villas. Each flatmate adds 25 % of the base tax, rounded up.
- **Seized houses go to auction (2026-11-13).** Furniture and chest become one `storage_lots` row instead of being deleted. Contract: `docs/STORAGE_AUCTION.md`.
- **Gems use Stripe test mode only.** `GEMS_CHECKOUT_MODE` is `off` by default; production keys are refused everywhere. Details: `docs/STRIPE.md`.
- **Welcome bonus is not tied to email verification (2026-11-07).** There is no verification flow.
- **Error reports (2026-12-17).** `config/sentry.php` and `App\Support\TelemetryScrubber`: headers by allowlist (`SAFE_HEADERS`), no body, query string, user, function argument or Artisan argument. `ApiRejectedException` is a refusal, not an error, so it is never reported. PHPUnit sends nothing. In the dev container, `docker-entrypoint.sh` copies `SENTRY_*` into `.env`, since `php artisan serve` does not pass the container env to the web server. Contract: `docs/TELEMETRY.md`.
- **Client IP.** Behind Cloudflare the IP comes from `CF-Connecting-IP` only when the origin secret matches; otherwise from the last `X-Forwarded-For` hop (`app/Support/ClientOrigin.php`). The code works with and without Cloudflare.

## Never do

- Never trust an amount, count, time or score sent by a client, the socket's admin target included: the account comes from the socket.
- Never add a route that pays or changes state outside the `realtime` group when the socket is the judge.
- Never write a balance directly or add a balance column.
- Never edit an old migration.
- Never sell an item in a shop cheaper than a buyer NPC pays for it (no buy-then-sell loop).
- Never add a coin source without a limit (cooldown, duration, stack or daily cap).
- Never pay a player with coins another player lost to a fine or a tax.
- Never weaken or delete a test to make the suite pass.
- Never add a header that carries a secret, a token or an IP to `TelemetryScrubber::SAFE_HEADERS`.

## Docs, skills, agents

- Contracts: `docs/BANK.md`, `MARKET.md`, `POLICE.md`, `LOCKPICK.md`, `STORAGE.md`, `STORAGE_AUCTION.md`, `TASKS.md`, `TUTORIAL.md`, `TOOLS.md`, `ADMIN.md`, `PUB.md`, `RESPAWN_BED.md`, `STRIPE.md`, `RGPD.md`.
- Skill: `backend-game-data`. Agents: `game-designer` before a new job, reward or sink; `economist` before shipping a price, reward, fee or cap; `red-team` for auth, billing and API changes.
- Deployment (release step, scheduler, env): `deploy/CLAUDE.md`.

## Checks

- `make test` runs the backend tests in Docker. Use a dedicated `*_test` database when another session may run tests at the same time: a shared `campus_cove_test` deadlocks.
- `make migrate`, `make seed`, `make playtest-accounts`.
