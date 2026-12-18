# Game test plan

## Application overview

`/game`: a Three.js town drawn on one canvas, with the HUD in HTML over it. Only the HTML can be read by a test; the 3D scene (avatars, bubbles over heads, models) cannot. Player position is the HUD text `XYZ x, y, z`.

**Accounts:** player one for most scenarios, player two for the two-player suite, a throwaway account where a first entry is needed. The API of the socket allows one session per account: never open the game twice with the same account, except in 7.4.

**Before this area:** run `npm run stack:accounts` in `e2e/`. It resets the coins, health, hunger and thirst. A player left in the game keeps getting hungry, then loses health.

## How to drive the game

Put these helpers in `e2e/tests/game/game.ts`. Every one of them was tried during the exploration.

1. **Assets from the disk.** Through the Docker mount a load takes about 190 s; with this route it takes 50 to 70 s. Set it on the context before opening the page:
   `context.route((url) => url.port === '5273' && url.pathname.startsWith('/assets/'), …)` which fulfils with `path: front/public + pathname` when the file exists and calls `route.continue()` otherwise.
2. **Viewport** 800 × 500, and `test.setTimeout(300_000)`. At 1280 × 720 the game runs at 3 to 6 frames a second.
3. **`enterGame(page)`**: open `/game`, wait for the progress bar "Entering Campus Town". Then loop: if the button "Enter the town" is shown, click it (first entry only: nothing loads further until it is clicked); stop when the progress bar is hidden and the button is not shown.
4. **Pointer lock.** A headless page never gets it and the game ignores movement without it. After the load, override it in the page: `document.pointerLockElement` returns the canvas while a flag is on, `document.exitPointerLock` turns the flag off, `HTMLElement.prototype.requestPointerLock` turns it on, and each change dispatches `pointerlockchange` on `document`. Turning it on closes the Pause menu by itself: do not click "Resume" as well. Turning it off opens the Pause menu.
5. **Wait until the player can move.** The loading screen does not wait for the collisions, and the player stands still until they are there (finding 16 of the README). Hold S and W in turn until the XYZ text changes (up to 60 s).
6. **`tap(page, code)`**: dispatch `keydown` and `keyup` in the same `page.evaluate`, on `document.activeElement`, with `bubbles: true`. `keyboard.press` is too slow for the watch: at a low frame rate the two events are more than 250 ms apart, which counts as holding the key.
7. **`walkUntil(page, key, test)`**: `keyboard.down`, read XYZ every 60 ms until the test passes, `keyboard.up`. Never walk for a fixed time: the distance depends on the frame rate.
8. **`aimAt(page, target)`**: the mouse turns the view by 0.002 rad per pixel. After a teleport the view faces −z. With `d = target − position`, send `mousemove` events on `document` adding up to `movementX = −atan2(−dx, −dz) / 0.002` and `movementY = −atan2(dy, hypot(dx, dz)) / 0.002`, in ten steps.
9. **`openAdminConsole(page)`** (admins only): `tap('KeyT')`, wait for the region "Watch", `tap('ArrowDown')` twice, `tap('Enter')`, wait for the region "Admin panel". Admin is the seventh tile.
10. **`teleport(page, place)`**: in the console, tab "Places", click the button with the exact name (some names appear twice: use `.first()`), wait for XYZ to change, then "Close the admin panel".

The Use action is G or right click. Left click punches.

One load costs a minute. Keep one page per file with `test.describe.configure({ mode: 'default' })`, a worker-scoped or `beforeAll` page, and bring the player back to a known place at the start of each test (teleport to "Town square"), so each test still stands alone.

Errors such as `[voice] could not join the voice room` in the console come from the headless browser and can be ignored.

## Test scenarios

### 1. First entry

**Seed:** `e2e/tests/seed.spec.ts`

#### 1.1. Create a character and enter the town [P1]

**File:** `e2e/tests/game/first-entry.spec.ts`

**Steps:**
1. As a new account, open `/game`.
   - expect: the progress bar "Entering Campus Town" and its four steps: Your character, The town and buildings, Shops, decor and neighbours, Joining the server
   - expect: the region "Create your character" with the groups Body (Man, Woman), Face (6), Build (Slim, Normal, Broad), Skin tone (8), Haircut (Classic, Short, Long, Curly, Buzz cut, Ponytail), and a "Hair colour" field
2. Press Escape.
   - expect: the creator is still shown
3. Click "Woman", "Ponytail" and "Broad".
   - expect: each has `aria-pressed="true"`
4. Click "Enter the town" and wait for the end of the load.
   - expect: the dialog "Pause" and the HUD: "Campus Town", Health 100, Stamina 100, nine hotbar slots
   - expect: the region "First day · 1/5" with "Pick 6 apples at the orchard"
5. Reload and enter again.
   - expect: the creator is not shown

#### 1.2. Skip the tutorial [P2]

**File:** `e2e/tests/game/first-entry.spec.ts`

**Steps:**
1. Right after 1.1 step 4 (own account if run alone), with the Pause menu closed and the cursor free, click "Skip" in "First day · 1/5".
   - expect: "Skip the tutorial? You will not get the New citizen badge. You can resume it in the settings." with "Keep going" and "Skip"
2. Click "Keep going".
   - expect: the quest is back
3. Click "Skip" twice (ask, then confirm).
   - expect: the quest region is gone
4. Open Pause, Options, tab Interface.
   - expect: a "Resume the tutorial" button
5. Click it.
   - expect: the region "First day" is back

### 2. Moving

**Seed:** `e2e/tests/seed.spec.ts`

#### 2.1. Walk in the four directions [P1]

**File:** `e2e/tests/game/movement.spec.ts`

**Steps:**
1. As player one, teleport to "Town square".
   - expect: XYZ is about 0, 1.6, 13
2. Hold S, A, W and D in turn until XYZ changes by one metre.
   - expect: S raises z, W lowers z, A lowers x, D raises x

#### 2.2. Jump [P3]

**File:** `e2e/tests/game/movement.spec.ts`

**Steps:**
1. Hold Space and read the second number of XYZ often for 2 s.
   - expect: it goes above 1.6, then comes back to 1.6

#### 2.3. No movement while paused [P2]

**File:** `e2e/tests/game/movement.spec.ts`

**Steps:**
1. Free the pointer so the Pause menu opens, then hold W for 2 s.
   - expect: XYZ does not change

### 3. Pause menu and options

**Seed:** `e2e/tests/seed.spec.ts`

#### 3.1. Pause menu [P1]

**File:** `e2e/tests/game/pause.spec.ts`

**Steps:**
1. Free the pointer.
   - expect: the dialog "Pause" with Resume, Options, Lobby and Log out
2. Click "Resume".
   - expect: the dialog is hidden
3. Free the pointer again and click "Lobby".
   - expect: the URL is `/home`

#### 3.2. Options tabs [P2]

**File:** `e2e/tests/game/options.spec.ts`

**Steps:**
1. Open Pause, then "Options", and click each tab.
   - expect: Mouse and camera: "Mouse sensitivity", "Invert vertical axis", "Field of view", "Reduce camera motion…"
   - expect: Audio: "Master volume", "Effects volume" and "Music volume" at 100 %
   - expect: Graphics: Low, Medium, High, three checkboxes, and "Apply and reload" disabled while nothing has changed
   - expect: Interface: language, "Show coordinates", "Reduced screen effects" and the six styles
   - expect: Controls: the key list and the keys of each sport
   - expect: Voice: "Push to talk" selected, microphone, output and volumes

#### 3.3. Hide the coordinates [P2]

**File:** `e2e/tests/game/options.spec.ts`

**Steps:**
1. In Interface, untick "Show coordinates".
   - expect: no text matches `/XYZ -?\d/` (the help line also holds the word XYZ)
2. Tick it again.
   - expect: the text is back

#### 3.4. Change the language in the game [P2]

**File:** `e2e/tests/game/options.spec.ts`

**Steps:**
1. In Interface, click "fr".
   - expect: the menu reads "Reprendre", "Accueil" and "Se déconnecter"
2. Go back to English. The button "en" is named "Language fr" for assistive tools (finding 17 of the README): locate it by its text.
   - expect: the menu reads "Resume"

### 4. Panels

**Seed:** `e2e/tests/seed.spec.ts`

#### 4.1. Every panel opens and closes with its key [P1]

**File:** `e2e/tests/game/panels.spec.ts`

**Steps:**
1. As player one, `tap` the key of each row, check the panel, then `tap` the key again (Escape for the last two).

| Key | Expected |
|---|---|
| E | heading "Inventory", "On you" and "Bank" amounts, region "Wardrobe" |
| J | region "Tasks" with 35 items |
| Tab | region whose name starts with "Players here" |
| T | region "Watch" |
| M | "Cove map" with "Close the map" |
| U | region "Your cart": "Your cart is empty. Click an item in a shop to add it." |
| P | region "Your character" with Cancel and Save |
| Enter | text field "Chat message" |

   - expect: after each second press the panel is gone

#### 4.2. Watch apps [P2]

**File:** `e2e/tests/game/watch.spec.ts`

**Steps:**
1. Open the watch.
   - expect: GPS, Bank, Contacts, Trade, Alarm, Sport and Admin, with GPS selected (`[data-watch-selected]`)
2. `tap` ArrowRight.
   - expect: Bank is selected
3. `tap` Enter.
   - expect: the Bank app with the cash and bank amounts (it reads "Loading…" for a second or more)
4. `tap` Backspace twice.
   - expect: the apps, then no watch

#### 4.3. Edit the character [P2]

**File:** `e2e/tests/game/character.spec.ts`

**Steps:**
1. Open the editor with P, choose another haircut and click "Save".
   - expect: the editor closes by itself. Saving takes more than 3.5 s: wait for the region to be hidden before pressing P again (it was seen still open after 3.5 s; the closing is read only)
2. Open it again.
   - expect: the new haircut has `aria-pressed="true"` (read only)
3. Choose another one and click "Cancel", then open it again.
   - expect: the saved haircut is still the pressed one (read only)

#### 4.4. Say something [P2]

**File:** `e2e/tests/game/chat.spec.ts`

**Steps:**
1. `tap` Enter, fill "Chat message" with "Hello town" and press Enter with `locator.press`.
   - expect: the field is gone and the HUD shows "You: Hello town"
2. `tap` Enter, type a few letters and press Escape.
   - expect: the field is gone and nothing is said

### 5. Money

**Seed:** `e2e/tests/seed.spec.ts`

Read the balances at the start of each test and compare with them: do not count on fixed amounts.

#### 5.1. Withdraw and deposit at the ATM [P1]

**File:** `e2e/tests/game/atm.spec.ts`

The ATM of the town hall is at x 7, z 10.5.

**Steps:**
1. Teleport to "Town square". Walk with S to z 13.6 or more (a bus shelter blocks the way closer to the hall), with D to x 6.9 or more, then with W to z 12.4 or less.
   - expect: the prompt "Use the ATM"
2. `tap` G.
   - expect: the region "ATM" with "Please choose a service"
3. Open "Cash withdrawal" (each service has two buttons with the same name: use `.first()`).
   - expect: "Confirm" is disabled while the amount is empty
4. Fill "Amount" with 100 and confirm.
   - expect: "Take your cash." and 100 less in the bank
5. Go back and open "Balance inquiry".
   - expect: "On you" is 100 more and "Bank" 100 less than before
6. Go back and open "Recent transactions".
   - expect: the first line is "Withdrawal" with -100
7. Go back, open "Cash deposit", fill 100 and confirm.
   - expect: "Cash deposited."
8. Click "Exit".
   - expect: the ATM is closed

#### 5.2. Buy at Crispin's Hardware [P1]

**File:** `e2e/tests/game/shop.spec.ts`

The alarm on the counter costs 400 in cash: first give player one 500 in cash with the admin console (5.4).

**Steps:**
1. Teleport to "Crispin's Hardware". Walk with W to z −77.3 and `tap` G (prompt "Open").
2. Walk with W to z −82.1, then with D to x −364.8 or more.
3. Aim at (−364.85, 1.58, −80.9) from the position read in XYZ.
   - expect: an item card "Home Alarm", "Furniture", 400
   - expect: no price tag anywhere over the shelves (project rule)
4. `tap` G twice.
   - expect: "Home Alarm added (2 in your cart)."
5. `tap` U.
   - expect: the region "Your cart" with one line, quantity 2, total 800 and "Pay 800 here"
6. Click "One less Home Alarm".
   - expect: "Pay 400 here"
7. Click "Pay 400 here".
   - expect: the cart closes by itself after a few seconds
8. Open the inventory.
   - expect: "Home Alarm" is there and "On you" is 400 less

#### 5.3. Cart away from a cashier [P3]

**File:** `e2e/tests/game/shop.spec.ts`

**Steps:**
1. Put one item in the cart as in 5.2 steps 1 to 4, teleport to "Town square" and `tap` U.
   - expect: the line is still there and there is no "Pay … here" button (documented in `docs/SHOP_CART.md`, read only)
2. Click "Remove Home Alarm".
   - expect: "Your cart is empty…"

#### 5.4. Admin console: give money and an item [P1]

**File:** `e2e/tests/game/admin-console.spec.ts`

**Steps:**
1. As player one, open the admin console.
   - expect: the tabs Give, Powers, House, Places and Events, the player "Me", its cash and bank
2. Fill the amount with 500 and click "Give" in the money form.
   - expect: "500 coins in cash given to …" and 500 more in cash
3. Search "cookie", choose "Cookie" and click "Give 1 × Cookie to Me".
   - expect: "1 × Cookie given to …"

### 6. Work

**Seed:** `e2e/tests/seed.spec.ts`

#### 6.1. Pick an apple [P1]

**File:** `e2e/tests/game/orchard.spec.ts`

**Steps:**
1. As player one, teleport to "Orchard" and walk with W to z −102.2 or less.
   - expect: the prompt "Pick" with "Hold 3 s for an apple"
2. Hold G (`keyboard.down`) until a message is shown, 12 s at most, then release.
   - expect: "Picking an apple…" while holding, then "Apple picked · 1 in your basket" (the number is one more than before)

#### 6.2. Let go too early [P2]

**File:** `e2e/tests/game/orchard.spec.ts`

**Steps:**
1. Same start. Hold G for one second, then release and wait 4 s.
   - expect: "Picking an apple…" goes away and no "Apple picked" is shown

### 7. Two players

**Seed:** `e2e/tests/seed.spec.ts`

Two contexts, player one then player two, both with the asset route. The second load takes about two minutes while the first game runs. Use `test.setTimeout(480_000)` and share both pages across the file.

#### 7.1. They see each other in the list [P1]

**File:** `e2e/tests/game/two-players.spec.ts`

**Steps:**
1. With both in the town, `tap` Tab on player one.
   - expect: "Players here (1)" with player two's `name#tag`, a volume slider and a "Mute" button
2. Click "Mute".
   - expect: the button reads "Unmute" (read only)

#### 7.2. An admin gives coins to the other player [P1]

**File:** `e2e/tests/game/two-players.spec.ts`

**Steps:**
1. On player one, open the admin console and choose player two in the radio group "Player".
2. Give 100 in cash.
   - expect: player two reads "… gave you 100 coins in cash."

#### 7.3. An admin brings the other player [P2]

**File:** `e2e/tests/game/two-players.spec.ts`

**Steps:**
1. With player two chosen in the console, click "Bring here".
   - expect: player two's XYZ is within 2 m of player one's XYZ

#### 7.4. One session per account [P2]

**File:** `e2e/tests/game/session.spec.ts`

**Steps:**
1. Open the game as player two. In another context, open the game as player two again.
   - expect: within about 70 s (the load of the second page) the first page shows the status "Disconnected from realtime room."
   - expect: the first page stays on `/game`
