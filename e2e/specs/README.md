# CampusCove browser tests: plans

Written on 2026-12-16 from a live exploration of the test stack (headless Chromium) and the code. Expected results were seen in the browser unless a line says "read only" (taken from the code or a document, never seen): check those first, and if the app differs, report it instead of bending the test.

## Areas

| Order | Plan | Test folder | Scenarios | P1 | P2 | P3 | Accounts |
|---|---|---|---|---|---|---|---|
| 1 | [guest.md](guest.md) | `e2e/tests/guest/` | 16 | 7 | 6 | 3 | none |
| 2 | [settings.md](settings.md) | `e2e/tests/settings/` | 6 | 2 | 3 | 1 | none |
| 3 | [gems.md](gems.md) | `e2e/tests/gems/` | 2 | 1 | 1 | 0 | player one, nothing changed |
| 4 | [account.md](account.md) | `e2e/tests/account/` | 10 | 5 | 4 | 1 | player one for reading, throwaway accounts |
| 5 | [auth.md](auth.md) | `e2e/tests/auth/` | 14 | 7 | 6 | 1 | throwaway accounts only |
| 6 | [friends.md](friends.md) | `e2e/tests/friends/` | 8 | 3 | 5 | 0 | two throwaway accounts per test |
| 7 | [admin.md](admin.md) | `e2e/tests/admin/` | 19 | 5 | 9 | 5 | player one as admin, throwaway targets |
| 8 | [game.md](game.md) | `e2e/tests/game/` | 23 | 10 | 11 | 2 | player one, player two, throwaway accounts |
| | **Total** | | **98** | **40** | **45** | **13** | |

P1 is the critical path, P2 is important, P3 is nice to have. Generate the areas in the order above, and all the P1 of an area before its P2 and P3. Within the game area: `game.ts` helpers, then panels, movement, pause, ATM, shop, orchard, and the two-player files last.

Every scenario uses the seed `e2e/tests/seed.spec.ts` (opens `/home` as player one). Files of guest, auth and settings replace its session with an empty one.

## Stack

| What | Where |
|---|---|
| Site | `http://localhost:5273` (the `baseURL`) |
| API | `http://localhost:8100/api` (`API_URL` in `accounts.ts`) |
| Socket | `http://localhost:3100` |

From `e2e/`: `npm run stack:up`, `npm run stack:down`, `npm run stack:accounts` (resets the two playtest accounts), `npm test`. Never touch ports 5173, 8000 and 5432: they belong to other projects.

## Rules for the generator

1. **Saved sessions.** `PLAYER_ONE` and `PLAYER_TWO` in `e2e/tests/accounts.ts`, both admins. Signing in deletes every older token of the account, so a test must never sign in, sign out, reset, suspend, ban or delete these two.
2. **Where the sessions are written.** Their path `.auth/…` depends on the folder the command runs from: `e2e/.auth/` with `npm test`, but `.auth/` at the repository root with the MCP server. The root folder holds tokens and is not ignored by git. Recommended first step: make the path absolute in `accounts.ts`, for example with `fileURLToPath(new URL('../.auth/player-one.json', import.meta.url))`.
3. **A new context is not empty.** `browser.newContext()` takes the project's session. For a guest, pass `storageState: { cookies: [], origins: [] }`.
4. **Request limit.** Register, login, forgot-password and reset-password share 10 requests a minute per IP. Every run, and every MCP setup, uses 2 for the saved sessions. Put the throwaway accounts behind one helper that keeps count and waits for the next minute on a 429:
   - `newAccount()`: `POST /register` with `email`, `username`, `password`, `accepted_terms: true`, `age_confirmed: true`. It answers `{ user, token }`. Write that as JSON in `localStorage.campus_cove_auth` to be signed in without another request. Use a unique name each time and an `@campuscove.test` address, and keep the password in memory only.
   - For an account that only has to exist (target of an admin action), `POST /admin/users` with player one's token (`username`, `email`, `password`) does not count in the limit.
   - One account can serve a whole file when its tests do not change it.
   - Failed sign-ins and 429 answers also raise a suspicion score on the IP. Never send injection strings or probe addresses (`.env`, `wp-admin`, `*.php`) to the API.
5. **Locators.** Headings and buttons are put in capitals by CSS: use roles and names. Auth pages have two `<main>`: use `#main`.
6. **Waiting.** The development server compiles a page on its first visit (3 to 10 s, up to 30 s in the admin). Wait for the heading or the table, never a fixed time. Admin success messages can go away quickly: assert on the row as well.
7. **Secrets.** Never print the playtest password or a token, never write one in a file that git follows.
8. **Product rules.** Shops show no price tags. CampusCove is presented as a real product in every file.
9. **Data left behind.** Accounts and shop items created by tests stay in the isolated database. Names must be unique, and no test may count all the rows of a table.

## Findings

Real problems seen during the exploration, not fixed. Do not write a test that expects the broken behaviour. Where a P1 or P2 path is broken, a `test.fixme` with the finding number is welcome.

### Broken actions

1. **Admin shop, Restore.** Delete an item, then click "Restore" on its row. `POST /admin/shop/items/{id}/restore` answers 404 and the item stays DELETED. The bulk Restore works.
2. **Admin shop, bulk delete.** Tick items, choose "Soft-delete", apply. The API answers 422: the page sends `soft_delete`, the API expects `soft-delete`.
3. **Admin users, Restore.** Soft-delete a user: the row leaves the list for good, so "Restore" can never be clicked.
4. **Admin users, message.** Edit a user and save: "User updated." is erased as soon as the list reloads.
5. **Admin page titles.** `/admin/housing` and `/admin/npc`: the tab title holds a broken character after "Admin".
6. **Friends, undoing a block.** B blocks A. As A, `DELETE /friends/{id of B}` answers 200, after which A can send B a new request.
7. **Settings, reserved keys.** Click a key to change it and press Escape or Shift: the "reserved" message never shows.
8. **Settings, missing keys.** The cart key (U) is not in the list, although `docs/SHOP_CART.md` says it can be changed.
9. **Forms.** Auth pages nest two `<main>`. The fields of the admin "New item" window and of the user form have no linked label.
10. **Admin shop, counts.** The list says 20 rows a page and 147 in total, but page 1 shows 12: cosmetics are removed after the page is loaded.
11. **Lobby, friend button.** Clicking a friend's message icon does nothing (read only).
12. **Admin users, long lists.** Only the 20 latest accounts are shown, with no pages (read only). Search still finds the others.
13. **Admin inventories, deleted accounts.** Deleted accounts are still listed (`deleted_3`) and can be given items.
14. **Legal notice.** The publisher block (`front/src/seo/site.ts`) still holds placeholder names and wording that breaks the product voice rule.
15. **Boxes with the same name.** Two tasks are called "Sharpshooter". In the admin console, "Cove Boxing Club" and "Cove Ice Rink" appear twice in Places.

### Game

16. **Standing still after the load.** The loading screen goes away before the collisions of the town are ready. The player can jump but not walk, for 2 to 4 s with files from the disk and more than 20 s on a slow connection.
17. **Options, wrong button names.** Each group of buttons is wrapped in one label, so the first button takes the name of the group: "Language fr" instead of "en", "Quality Medium High" instead of "Low".
18. **Player list name.** The region is called "Players here ()": the number is missing (`front/src/components/game/GamePlayerList.vue:48`). The heading is right.
19. **Wrong key in the shops.** The item card and the empty cart say "Click to add to cart", but a left click punches. The item is added with Use (G or right click).
20. **Shop name twice.** The door label reads "Crispin's Hardware · Crispin's Hardware".

Worth knowing, not bugs: an unknown invite code is accepted without a word at registration, and below 4 frames a second a short press on the watch key counts as a long one.

## Not covered

| What | Why |
|---|---|
| Buying gems | Stripe is off in this stack |
| `/robots.txt`, `/sitemap.xml`, prerendered pages | Made by the production build only; the development server answers with the 404 page |
| Saving in the zone editor and in the NPC editor | It writes JSON files into the repository. Only the opening of the pages is tested |
| Banning an IP address | It would lock out the machine running the tests |
| 3D picture: avatars, chat bubbles and names over heads, models, lights | Drawn in WebGL, nothing to read in the page. A second player's chat line shows only as a bubble |
| Sports, boxing, dance, darts, Drink Fast, Meter Shot | Timing of 100 to 300 ms, while the headless game runs at 3 to 10 frames a second |
| Voice | No microphone, and the headless browser cannot join the voice server |
| Pub quiz, storage sale, Saturday market | Tied to the clock of Paris and several minutes long; the socket tests cover them |
| Police, pickpocket, lockpicking, cash bag at death | Need several players, precise places and long waits |
| Buying, furnishing and taxing a house | Not explored in the game. The admin prices are covered |
| Trades between two players | Not explored |
| Finishing the first-day tutorial | Six apples, a sale, an ATM and a darts game: too long for one test. Start, skip and resume are covered |
| Other shops, farm, pub and café orders | Not explored. Crispin's Hardware stands for the shops, the orchard for the jobs |
| Real mouse capture | A headless page cannot get the pointer lock; the tests fake it |
| Touch play | The game has no touch controls |
| Other browsers | The project is set up for Chromium only |
