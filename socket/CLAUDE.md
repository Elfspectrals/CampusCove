# Socket (Colyseus, Node, TypeScript)

The socket owns live state: position, reach, cooldowns, timers, random rolls and anti-cheat. It never stores money or items; it asks Laravel.

## Key files

| Path | Role |
|---|---|
| `server.ts` | Boot |
| `src/CityRoom.ts` | The city room: one instance of the town, message registration |
| `src/backend.ts` | Calls to Laravel on the `realtime` routes, signed with `REALTIME_SHARED_SECRET` |
| `src/internal.ts` | HTTP routes only Laravel calls (`X-Realtime-Secret`): housing change, IP ban, task tier reached, tutorial change |
| `src/config.ts` | Environment: `BACKEND_API_URL`, `REALTIME_SHARED_SECRET`, `WORLD_MANIFEST_URL`, `LIVEKIT_*`, `CITY_MAX_PLAYERS`, `SURVIVAL_TIME_SCALE`, `CLOUDFLARE_*` |
| `src/world.ts` | World read from `world.manifest.json`, teleport destinations |
| `src/movement.ts`, `src/players.ts` | Movement checks and player state |
| `src/types.ts` | Shared message and state types |
| `src/pubConstants.ts`, `policeConstants.ts`, `busConstants.ts` | Tunable constants, one module per feature |
| `src/sports/` | Sports matches, races, routines and robots |
| `src/*.test.ts`, `src/sports/*.test.ts` | Sibling tests of the game logic |

## Rules

- Use the `socket-message` skill for a new client message or broadcast.
- The socket is the authority on live state: position, reach, cooldowns, action durations, game timers and random rolls. Start and end times come from the server clock; the client may only be late, never early.
- Treat every message field as hostile: validate type and range, check reach and zone, rate-limit.
- Rewards are requested from Laravel through `backend.ts` on the `realtime` routes, with the outcome the socket computed, never a number the client sent.
- Keep tunable constants in one module (`pubConstants.ts` style) and cover game logic with a sibling `*.test.ts`.

## Decisions

Each line is a standing constraint. The full story and status are in `.claude/rules/roadmap.md` under the named section.

- **Server clock with a fixed network allowance.** Meter Shot 250 ms, lockpick 150 ms, pickpocket 120 ms. The client's own time is ignored. Roadmap: Close the money printers.
- **Replay inputs, do not trust results.** Drink Fast sends press and release steps; `drinkFastSim.ts` replays them at a fixed 1/60 s step. The golden test is shared with `front/src/game/pub/drinkFast.test.ts`.
- **Judge from where the player really is.** Reach is checked on the server position: ATM 2.5 m, furniture storage 2.5 m, market stall 3 m, auction bid circle 6 m, pickpocket 1.5 m inside a 60° cone behind the victim.
- **Emergent gameplay.** Before an action ships, list what the player can still do while it runs and decide each case (`global.md`). Example: the tennis server is put on the baseline and locked, and the toss is only hit from under the ball.
- **Hearing ranges.** Chat 30 m and not through house walls, voice 30 m (kept up to 34 m), pseudo hidden past 25 m, lockpick noise 12 m, alarm siren 25 m.
- **No chat log (2026-11-11).** Chat is a bubble over the speaker, sent to nearby players only.
- **Voice through self-hosted LiveKit (2026-11-12).** The socket signs the token, one LiveKit room per city instance, and the socket subscribes listeners every 500 ms through the admin API. Tokens must allow subscribe, or LiveKit silently refuses the admin subscriptions. Known open hole: a modified client could subscribe to the whole instance. Contract: `docs/VOICE.md`.
- **Crimes go through one entry.** Any feature reports a crime with `reportCrime` (`wanted.ts`). The wanted level is owned by the socket. Contract: `docs/POLICE.md`.
- **Scheduled events use Paris time.** Pub quiz 21:00, storage sale 19:00, market Saturday 15:00 to 17:00. Each has an admin start for tests.
- **Sports.** A disconnected player may come back within 10 s, then forfeits. Robots are run by the server, never listed with players and left out of the boards; a win against one counts for the tasks.
- **Admin powers live in memory.** They are kept by the socket and never saved. Laravel re-checks the admin on every call. Contract: `docs/ADMIN.md`.
- **Uniforms and lent gear are forced by the socket**, not chosen by the client.
- **The world manifest is required at boot.** The socket refuses to start without `WORLD_MANIFEST_URL` (dev: served by the front; production image: embedded).
- **V1 size.** 15 to 20 players per city instance.
- **Error reports (2026-12-17).** `src/instrument.ts` is the first import of `server.ts`. Every `console.warn` and `console.error` becomes a GlitchTip report, so a failed action keeps being logged with `console.warn` and its context. `telemetryScrub.ts` keeps no request header or body (the realtime secret, the join token). Contract: `docs/TELEMETRY.md`.

## Never do

- Never trust a position, time, count, score or amount sent by the client.
- Never let an action finish earlier than the server clock allows.
- Never pay or grant anything from the socket itself; call Laravel with the outcome computed here.
- Never accept an action from where the flow assumes the player is.
- Never add a message without type and range validation, a reach or zone check and a rate limit.
- Never spread tunable numbers through handlers; they go in the feature's constants module.
- Never store chat lines.
- Never log a chat line, a token or a secret: every warning is sent as an error report.
- Never ship game logic without a sibling test.

## Docs, skills, agents

- Contracts: `docs/POLICE.md`, `LOCKPICK.md`, `VOICE.md`, `MARKET.md`, `BANK.md`, `PUB.md`, `STORAGE.md`, `STORAGE_AUCTION.md`, `TUTORIAL.md`, `TASKS.md`, `TOOLS.md`, `ADMIN.md`, `BUS.md`, `docs/sports/*.md`.
- Skills: `socket-message`, `colyseus-multiplayer`. Agents: `red-team` for anti-cheat, `economist` for anything that pays.
- Deployment (image, env, `/ws` proxy): `deploy/CLAUDE.md`.

## Checks

- `cd socket && npm test` and `npm run typecheck`.
- `make rebuild-socket` after any change: the dev container has no source volume.
