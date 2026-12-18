# Lobby and account test plan

## Application overview

The signed-in shell: `/home` (the lobby), the header, the profile menu, and the two privacy actions (data export and account deletion).

**Accounts:** player one's saved session for pages that change nothing. A throwaway account (`newAccount()`, see the README) for the export and the deletion.

## Test scenarios

### 1. Lobby

**Seed:** `e2e/tests/seed.spec.ts`

#### 1.1. The lobby shows the player [P1]

**File:** `e2e/tests/account/home.spec.ts`

**Steps:**
1. As player one, open `/home`.
   - expect: the title is "Profile | CampusCove"
   - expect: the username and `#` with the four-digit tag of the saved session are shown
   - expect: Friends, Coins and Gems figures are shown
   - expect: a "Launch game" button

#### 1.2. Launch game opens the game [P1]

**File:** `e2e/tests/account/home.spec.ts`

**Steps:**
1. As player one, open `/home` and click "Launch game".
   - expect: the URL is `/game`
   - expect: a progress bar named "Entering Campus Town" (do not wait for the end of the load)

#### 1.3. Task list [P2]

**File:** `e2e/tests/account/home.spec.ts`

**Steps:**
1. As a new account, open `/home`.
   - expect: the Tasks panel lists 35 tasks, each with a progress text such as `0 / 100` and "Next: Bronze badge"

#### 1.4. New account without friends [P3]

**File:** `e2e/tests/account/home.spec.ts`

**Steps:**
1. As a new account, open `/home`.
   - expect: "No friends yet" and "0 of 0 online"
2. Click "Add friends".
   - expect: the URL is `/friends`

### 2. Header and menus

**Seed:** `e2e/tests/seed.spec.ts`

#### 2.1. Header links [P1]

**File:** `e2e/tests/account/shell.spec.ts`

**Steps:**
1. As player one, open `/home` and click in turn Friends, Settings and Lobby in the header.
   - expect: the URL is `/friends`, then `/settings`, then `/home`
2. Click the gems link ("Get gems (…)").
   - expect: the URL is `/gems`

#### 2.2. Phone menu [P2]

**File:** `e2e/tests/account/shell.spec.ts`

**Steps:**
1. With a 375 × 812 viewport, as player one, open `/home` and click "Open menu".
   - expect: Lobby, Friends, Settings and Play
2. Click Friends.
   - expect: the URL is `/friends`
3. Open `/home`, `/friends`, `/gems` and `/settings`.
   - expect: no horizontal scroll on any of them

#### 2.3. The session survives a reload [P2]

**File:** `e2e/tests/account/shell.spec.ts`

**Steps:**
1. As player one, open `/home` and reload.
   - expect: the URL is still `/home` and the username is shown

### 3. Personal data

**Seed:** `e2e/tests/seed.spec.ts`

#### 3.1. Download my data [P2]

**File:** `e2e/tests/account/privacy.spec.ts`

**Steps:**
1. As a throwaway account, open `/home` and, in "Privacy & data", start the export. Catch the download event.
   - expect: the file name matches `campuscove-data-YYYY-MM-DD.json`
   - expect: the JSON has the keys `exported_at`, `account_id`, `note` and `tables`

Limit: 5 exports and deletions a minute.

#### 3.2. Deletion refused without the right password [P1]

**File:** `e2e/tests/account/privacy.spec.ts`

**Steps:**
1. As a throwaway account, open `/home` and open the deletion form.
   - expect: "Delete forever" is disabled while the password is empty
2. Type a wrong password and click "Delete forever".
   - expect: "The password is incorrect." and the URL is still `/home`
3. Click "Cancel".
   - expect: the form is closed

#### 3.3. Delete my account [P1]

**File:** `e2e/tests/account/privacy.spec.ts`

**Steps:**
1. As a throwaway account, open the deletion form, type the right password and click "Delete forever".
   - expect: the URL is `/` and `localStorage.campus_cove_auth` is gone
2. Try to sign in with the same e-mail and password.
   - expect: "Wrong e-mail or password."
