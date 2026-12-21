# Front (Vue 3, TypeScript, Vite, Tailwind, Three.js, Rapier)

The front displays and sends intents. It never decides a reward, a roll or a time the server trusts.

Before touching `front/scripts/**` or `front/public/assets/**`, read `map-src/CLAUDE.md`: those folders belong to the 3D pipeline.

## Key files

| Path | Role |
|---|---|
| `src/api/http.ts`, `src/api/session.ts` | The single API client (`apiRequest`); token, user and wallet cache |
| `src/views/GameView.vue` | Assembles the game composables, nothing else |
| `src/composables/game/` | Wiring of the game: movement, realtime (`useGameRealtime`, `useRemoteAvatars`), interactions, houses, inventory |
| `src/game/` | Plain TS without Vue: scene (`gameScene.ts`), `collision/` (Rapier), `town/`, `sports/`, `watch/`, `store/`, each with sibling `*.test.ts` |
| `src/components/game/` | HUD and overlays: render and forward input |
| `src/game/graphicsQuality.ts` | The low, medium and high tiers |
| `src/game/sfx.ts` | Every game sound |
| `src/game/gltfLoaderFactory.ts` | The glTF loader with Draco; use it instead of `new GLTFLoader()` |
| `src/game/town/openHouses.ts`, `mergeStaticMeshes.ts` | Building load and merge; `MOVING_EXTERIOR_NODES` and `MOVING_INTERIOR_NODES` |
| `src/game/options.ts` | Player options saved in the browser |
| `src/theme/themes.ts`, `src/theme/layouts.ts` | The six styles and their page layouts |
| `src/i18n/messages.ts` | Every user-facing string, English and French |
| `src/seo/pages.ts` | Every indexable page |
| `vercel.json`, `vite.config.ts` | Hosting routes and headers, build |
| `src/telemetry/` | Error reports (`errorMonitoring.ts`, GlitchTip), audience events (`audience.ts`, Umami, `trackEvent`), which page counts as a page view (`pageViews.ts`), the privacy filter of both (`scrub.ts`) |

## Rules: game (Three.js + Vue HUD)

- Start a gameplay feature with the `game-feature` skill; prove it with `playtest-game` before calling it done.
- The front sends intents and renders results. It never computes a reward, a roll or a final time that the server trusts.
- Logic goes in a plain TS module under `src/game/` with a `*.test.ts`; Vue components in `components/game/` only render HUD and forward input; wiring lives in `composables/game/`.
- Every player action gets feedback: a sound from `sfx.ts`, a visual (particle, pop, counter) and a HUD change. Use the `game-feel` skill.
- Mini-game overlays share one look: reuse the layout and styling of `GameDarts.vue`, `GameDrinkFast.vue` and `GamePubRaceBoard.vue` for new boards and leaderboards, instead of a 3D model or a new style.
- Items in hand or in the world use the same `model.glb` as the item sold in the shop (`public/assets/items/<category>/<item>/`); do not ship a second model of the same object.
- Keep `graphicsQuality.ts` tiers in mind: every new effect must have a cheap path on low quality.

## Rules: site UI (Vue 3 + Tailwind)

- Every user-facing string goes through i18n (`src/i18n/messages.ts`) in English and French.
- Design for phone first, then tablet and desktop; no horizontal scroll at 360 px. Touch targets at least 44 px.
- Keep one visual language across pages: reuse existing components and Tailwind tokens before adding styles.
- Components render; data fetching and logic live in composables or `src/api/`.
- Use the `unslop` or `frontend-design` skill for a new page or a redesign, and keep the mockup in `docs/mockups/`.

## Rules: SEO

- Every indexable page is an entry in `src/seo/pages.ts` with a unique title and description in English and French; prerender and sitemap read from there.
- Private app routes stay `noindex` and share the app shell. Their list lives in `vercel.json` and `deploy/Caddyfile` (see `deploy/CLAUDE.md`).
- Content pages target a clear keyword theme (free browser 3D multiplayer game, life sim, campus town...) with one `h1`, real text and internal links.
- No mention of school or coursework in any content (see `global.md`).

## Decisions

Each line is a standing constraint. The full story and status are in `.claude/rules/roadmap.md` under the named section.

- **Performance floor (2026-11-11).** An office laptop with an integrated GPU and 8 GB RAM at about 30 fps. Costs with no visual sacrifice are fixed for every tier before a tier is added. Roadmap: Low-config performance.
- **Camera far equals the fog end.** 120 m on low, 180 m on medium, 250 m on high.
- **Buildings are merged by material at load.** A node the game moves or looks up by name must be listed in `MOVING_EXTERIOR_NODES` or `MOVING_INTERIOR_NODES`.
- **Characters are culled on one 2.5 m sphere; shop mannequins are static meshes**, not skinned characters (`src/avatar/characterCulling.ts`, `staticFigure.ts`).
- **No automatic tier choice** until frame rates are measured on a real low-end laptop.
- **Loading (2026-11-11).** The world loads in one parallel wave behind the loading screen. Lightmaps ship as WebP q85 at full size; halving them was rejected. Rapier is `@dimforge/rapier3d` with `vite-plugin-wasm`, not the compat build.
- **Six styles (2026-11-11).** Graphite lobby (default), Arcade, Comic, Tactical HUD, Console, Fireside. Saved in the browser (`cc.theme`), not on the account. Every `cc-*` class reads per-theme CSS variables. Roadmap: Site redesign with unslop.
- **HUD positions never change with the theme.** They are gameplay. Medal colours (bronze, silver, gold) are fixed too.
- **Home shows only real player data.** No hardcoded level, items, trophies or dates.
- **The watch is the phone (2026-11-13).** A new feature adds an app to the watch (`docs/WATCH_APPS.md`), not a menu of its own. Keyboard driven; movement and mouse look stay active.
- **No price tags (2026-11-14).** Aiming at an item shows only `GameStoreItemCard.vue`. `src/game/store/noPriceTags.test.ts` guards it (`global.md`).
- **Pause menu (2026-11-17).** A setting exists only when something obeys it. The keys of each sport are listed in the Controls tab only; no help lines in sport HUDs.
- **Sport cameras (2026-11-15).** The sport switches the view. `U` goes back to first person only where the sport stays playable. Football and basketball use the television view; the camera behind the attacker was dropped as too violent.
- **One way out of a sport.** "Leave the sport" in the Esc menu.
- **Chat is a bubble, no log (2026-11-11).** Voice mutes and volumes are saved per account in this browser.
- **Shops (2026-11-10).** Every shop works the same way: items and shelves, a clerk at a counter, a basket. Shop furniture is editable decor props, not baked into the interior.
- **Level editor.** Templates and zone files are committed JSON written by a dev-only Vite endpoint; production is read-only. Tweakpane is the approved panel dependency. Doc: `docs/MALL_EDITOR.md`.
- **Telemetry (2026-12-17).** Errors and performance go to a self-hosted GlitchTip, the audience to a self-hosted Umami, both off without their variables. Every report passes `src/telemetry/scrub.ts`; Umami loads only through `whenConsented` and checks `hasConsented` before each send, so a withdrawal applies at once. A journey step is a typed event in `audience.ts`. Contract: `docs/TELEMETRY.md`. Roadmap: Error monitoring and audience measurement.
- **Unit tests run on Node's test runner** (`node --experimental-strip-types --test`). No test framework is installed.

## Never do

- Never compute or send a reward, a roll, a score or a finish time the server will trust.
- Never call `new GLTFLoader()`; use `gltfLoaderFactory.ts`.
- Never add a price tag, a tag post or a prompt bubble over a shop item.
- Never build a 3D board or a new overlay style for a mini-game.
- Never hardcode a user-facing string, in the game or on the site.
- Never move a HUD element per theme.
- Never add an effect without a cheap path on the low tier.
- Never put logic in a Vue component; it goes in `src/game/` or a composable.
- Never add a setting that nothing obeys.
- Never add a dependency without asking.
- Never put a note or a doc under `public/`: the folder is served as is.
- Never send a name, e-mail, account id, token or typed text in an audience event or an error report, and never call `window.umami` or Sentry outside `src/telemetry/`.

## Reference games and products

Named in the roadmap as the model for a feel, never copied.

| Feature | Reference |
|---|---|
| Character creator | GTA Online |
| Tennis | Wii Sports Tennis; the landing star of Mario Tennis |
| Basketball | NBA Jam (jump shot, dunks, on fire) |
| Football | FIFA (assisted pass, through ball, tackles) |
| Boxing combo list | A Mortal Kombat move list |
| Storage auction | Storage Wars |
| Bed respawn | Minecraft |
| Voice settings | Discord |
| Level editor | Unreal Engine 5 |
| Watch, ATM | A real smartwatch, a real ATM |
| Pause menu | Full-screen pause menus of big games |

The sources read for each sport are listed in `docs/sports/<sport>.md`.

## Docs, skills, agents

- Docs: `docs/OPEN_WORLD.md`, `MALL.md`, `MALL_EDITOR.md`, `WATCH_APPS.md`, `CHARACTER.md`, `PLAYTEST.md`, `docs/sports/`, mockups in `docs/mockups/`.
- Skills: `game-feature`, `playtest-game`, `game-feel`, `camera-systems`, `input-systems`, `threejs-*`, `vue`, `vite`, `unslop`.
- Agents: `game-designer` for the fun of a loop, `topographer` for walk height bugs.

## Checks

- `make typecheck`, `cd front && npm run test:unit`, `npm run knip`, `npm run build`.
