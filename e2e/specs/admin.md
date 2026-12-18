# Admin test plan

## Application overview

The admin pages (`/admin/*` and `/NewNation`) are shown in the header once "Admin mode" is switched on in the profile menu. Both playtest accounts are admins.

**Accounts:** player one's saved session as the admin. A throwaway account for a non-admin, and as the target of every change. Never suspend, ban, delete or edit player one or two.

**Safety rules**
- Never click Save in `/admin/editor` or `/admin/npc`: in development it writes JSON files into the repository.
- Never ban an IP address in `/admin/security`: the only address seen is the machine running the tests.
- Destructive buttons open a native `confirm()`: register `page.once('dialog', (d) => d.accept())` before the click.

## Test scenarios

### 1. Access

**Seed:** `e2e/tests/seed.spec.ts`

#### 1.1. A normal player is kept out [P1]

**File:** `e2e/tests/admin/access.spec.ts`

**Steps:**
1. As a throwaway account, open in turn `/admin/users`, `/admin/editor` and `/NewNation`.
   - expect: the URL ends up as `/home` each time
2. Open the profile menu.
   - expect: there is no "Admin mode" entry

#### 1.2. Admin mode swaps the navigation [P1]

**File:** `e2e/tests/admin/access.spec.ts`

**Steps:**
1. As player one, open `/home`, open the profile menu and switch "Admin mode" on.
   - expect: the header shows Users, Shop Items, Shop Skins, Inventories, Housing, World Planner, Editor, NPC Interface, Security and New Nation
   - expect: `localStorage.campus_cove_admin_mode` is set
2. Reload.
   - expect: the admin links are still there
3. Switch it off.
   - expect: the header shows Lobby, Friends and Settings again

#### 1.3. Every admin page opens [P2]

**File:** `e2e/tests/admin/access.spec.ts`

**Steps:**
1. As player one, open each of `/admin/users`, `/admin/shop`, `/admin/shop-skin`, `/admin/inventories`, `/admin/housing`, `/admin/security`, `/admin/planner`, `/admin/editor`, `/admin/npc` and `/NewNation`.
   - expect: the URL does not change and the page shows its content (allow 30 s: the first visit compiles the route)

Do not assert the document titles of Housing and NPC Interface: see finding 5.

### 2. Users

**Seed:** `e2e/tests/seed.spec.ts`

#### 2.1. Create a user and find it [P1]

**File:** `e2e/tests/admin/users.spec.ts`

**Steps:**
1. As player one, open `/admin/users`. Fill "Username", "Email" and "Password (min 8)" (placeholders) with unique values and create.
   - expect: "User created." and a row with the username
2. Search for the e-mail (the search waits 350 ms).
   - expect: only that user is listed
3. Search for a string nobody has.
   - expect: "No users found."

#### 2.2. Suspend and unsuspend [P1]

**File:** `e2e/tests/admin/users.spec.ts`

**Steps:**
1. Create a throwaway account. As player one, search for it and click "Suspend".
   - expect: the row shows the suspended status and an "Unsuspend" button
2. Call `POST /api/login` with the throwaway's credentials.
   - expect: status 403 and "Account is suspended."
3. Click "Unsuspend".
   - expect: the row is active again, and signing in answers 200

#### 2.3. Ban and unban [P2]

**File:** `e2e/tests/admin/users.spec.ts`

**Steps:**
1. Same as 2.2 with "Ban" and "Unban".
   - expect: signing in answers 403 with "Account is banned.", then 200

#### 2.4. Reset a password [P2]

**File:** `e2e/tests/admin/users.spec.ts`

**Steps:**
1. Open the Edit dialog of a throwaway account, type a new password and click "Reset password".
   - expect: "Password reset applied."
2. Call `POST /api/login` with the new password.
   - expect: status 200

#### 2.5. Delete a user [P2]

**File:** `e2e/tests/admin/users.spec.ts`

**Steps:**
1. Search for a throwaway account, click "Soft-delete" and accept the confirmation.
   - expect: the row disappears
2. Call `POST /api/login` with its credentials.
   - expect: the sign-in is refused (read in the code, not seen)

### 3. Shop items

**Seed:** `e2e/tests/seed.spec.ts`

The fields of the "New item" window have no linked label: locate them by placeholder or by position inside the dialog.

#### 3.1. Life of an item [P1]

**File:** `e2e/tests/admin/shop.spec.ts`

**Steps:**
1. As player one, open `/admin/shop`, click "New item", fill a unique name with a coin price and create.
   - expect: "Item created." and the item is DRAFT
2. Click "Publish".
   - expect: LIVE and a message ending with "published."
3. Click "Unpublish".
   - expect: DRAFT
4. Click "Soft-delete" and accept.
   - expect: DELETED and a message ending with "deleted."

#### 3.2. A price is needed [P2]

**File:** `e2e/tests/admin/shop.spec.ts`

**Steps:**
1. Open "New item", leave both prices empty and create.
   - expect: "At least one currency price is required"

#### 3.3. Deactivate and activate [P2]

**File:** `e2e/tests/admin/shop.spec.ts`

**Steps:**
1. Create and publish an item, then click "Deactivate".
   - expect: INACTIVE
2. Click "Activate".
   - expect: the item is LIVE again

#### 3.4. Filter and sort [P3]

**File:** `e2e/tests/admin/shop.spec.ts`

**Steps:**
1. Choose a kind in the kind filter.
   - expect: every row is of that kind
2. Sort by name.
   - expect: the names of the page are in alphabetical order

#### 3.5. Skins list [P3]

**File:** `e2e/tests/admin/shop.spec.ts`

**Steps:**
1. Open `/admin/shop-skin`.
   - expect: a table with a Slot column, at least one row, and a "New skin" button

### 4. Inventories

**Seed:** `e2e/tests/seed.spec.ts`

#### 4.1. Give an item to a player [P2]

**File:** `e2e/tests/admin/inventories.spec.ts`

**Steps:**
1. As player one, open `/admin/inventories`, search for a throwaway account and select it.
2. Grant one item with an id taken from `GET /api/admin/shop/items` (`data[].item.item_def_id`, the Latte is `food_coffee`).
   - expect: "Item granted." and a row with the item and quantity 1
3. Click "Remove" on that row.
   - expect: the row is gone
4. Click "Reset player inventory" and accept.
   - expect: "Inventory reset complete."

#### 4.2. Unknown item [P3]

**File:** `e2e/tests/admin/inventories.spec.ts`

**Steps:**
1. Select a throwaway account and grant the item id `999999`.
   - expect: "The selected item def id is invalid."

### 5. Housing

**Seed:** `e2e/tests/seed.spec.ts`

#### 5.1. Change a price and put it back [P2]

**File:** `e2e/tests/admin/housing.spec.ts`

**Steps:**
1. As player one, open `/admin/housing`. In `[data-house=house_01]` (Maple Cottage) note the price and the tax.
2. Set the tax to 99 and save.
   - expect: "Maple Cottage: pricing saved. It applies to the next purchase and the next tax charge."
   - expect: "99 per day (custom)"
   - expect: a new line in "Recent admin actions"
3. Put the first values back and save (in a `finally`: the price starts at 2400 with the default tax).

### 6. Security

**Seed:** `e2e/tests/seed.spec.ts`

#### 6.1. Read the security page [P2]

**File:** `e2e/tests/admin/security.spec.ts`

**Steps:**
1. As player one, open `/admin/security`.
   - expect: the tiles and the event list are shown
2. Click the "Open CVEs" tile.
   - expect: "No Trivy scan received yet."
3. If the list has an IP address, click it.
   - expect: an "IP details" panel with "Ban 24 h" and "Ban permanently". Do not click them.

### 7. World tools

**Seed:** `e2e/tests/seed.spec.ts`

#### 7.1. World planner [P3]

**File:** `e2e/tests/admin/planner.spec.ts`

**Steps:**
1. As player one, open `/admin/planner`.
   - expect: "Planning only — the game is untouched"
2. Add a block and click "Export".
   - expect: "EXPORTED PLAN"
3. Click "Clear".
   - expect: the text starts with "Nothing planned yet"

#### 7.2. New Nation catalogue [P3]

**File:** `e2e/tests/admin/new-nation.spec.ts`

**Steps:**
1. Open `/NewNation`.
   - expect: the heading is "New Nation" and the filters All, Apartment, Skins & more and Fishing each show a count
