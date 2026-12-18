# Authentication test plan

## Application overview

Register, sign in, sign out, and the two password reset pages. A session is `localStorage.campus_cove_auth` (`{ user, token }`). Signing in deletes every older token of the account; signing out, resetting the password, suspending or banning revoke them too.

**Account:** a throwaway account per test, **never player one or two** (it would kill their saved session for the rest of the run). Guest context for every file: `storageState: { cookies: [], origins: [] }`.

**Request budget:** register, login, forgot-password and reset-password share one limit of 10 requests a minute per IP, and the setup project already uses 2. The cost of each scenario is given below. Space the files out, or run this area with a helper that waits when the API answers 429. See the README for the helper `newAccount()`.

Auth pages have two nested `<main>`: scope with `page.locator('#main')`.

## Test scenarios

### 1. Register

**Seed:** `e2e/tests/seed.spec.ts`

#### 1.1. A new account lands in the lobby [P1] (cost 1)

**File:** `e2e/tests/auth/register.spec.ts`

**Steps:**
1. Open `/register`. Fill a unique username (3 characters or more), a unique e-mail on `@example.com` and a password of 8 characters or more. Tick the two boxes and submit.
   - expect: the URL is `/home`
   - expect: the username is shown with a `#` and four digits
   - expect: the coins read 300 (welcome bonus)
   - expect: `localStorage.campus_cove_auth` holds a token

#### 1.2. Empty form [P1] (cost 0)

**File:** `e2e/tests/auth/register.spec.ts`

**Steps:**
1. Open `/register` and submit at once.
   - expect: "At least 3 characters.", "Enter a valid e-mail, like name@example.com." and "Tick both boxes to create your account."
   - expect: the focus is on the username field (`#reg-username`)
   - expect: the URL is still `/register`

#### 1.3. Password help and show button [P2] (cost 0)

**File:** `e2e/tests/auth/register.spec.ts`

**Steps:**
1. Open `/register`.
   - expect: "At least 8 characters." under the password
2. Type three characters.
   - expect: "5 more characters"
3. Type five more.
   - expect: "Good to go."
4. Click "Show", then "Hide".
   - expect: the field type goes to `text`, then back to `password`

#### 1.4. Username already taken [P1] (cost 1)

**File:** `e2e/tests/auth/register.spec.ts`

**Steps:**
1. Register with player one's username (read it from the saved session, `user.username`), a unique e-mail and a valid password.
   - expect: "Someone already has this name. Try another one."
   - expect: the URL is still `/register`

#### 1.5. Invite code from a link [P2] (cost 0)

**File:** `e2e/tests/auth/register.spec.ts`

**Steps:**
1. Open `/register?ref=ABC123`.
   - expect: the invite field is shown and holds `ABC123`
2. Open `/register` and click "I have an invite code".
   - expect: the empty invite field appears

#### 1.6. Links between the two forms [P3] (cost 0)

**File:** `e2e/tests/auth/register.spec.ts`

**Steps:**
1. On `/register`, click the "Sign in" link of the form.
   - expect: the URL is `/login`

### 2. Sign in and out

**Seed:** `e2e/tests/seed.spec.ts`

#### 2.1. Sign in with the Enter key [P1] (cost 2)

**File:** `e2e/tests/auth/login.spec.ts`

**Steps:**
1. Create a throwaway account through the API, in a guest page open `/login`, fill its e-mail and password and press Enter.
   - expect: the URL is `/home` and the username is shown

#### 2.2. Wrong password [P1] (cost 1)

**File:** `e2e/tests/auth/login.spec.ts`

**Steps:**
1. Open `/login`, fill `nobody-<unique>@example.com` and any password, and submit.
   - expect: an alert "Wrong e-mail or password." and the URL is still `/login`
2. Type in a field.
   - expect: the alert is gone

#### 2.3. Sign out [P1] (cost 1)

**File:** `e2e/tests/auth/logout.spec.ts`

**Steps:**
1. Sign in as a throwaway account by writing its session in `localStorage`, then open `/home`.
2. Open the profile menu in the header and click "Log out".
   - expect: the URL is `/` and `localStorage.campus_cove_auth` is gone
3. Open `/home`.
   - expect: the URL is `/`

#### 2.4. A signed-in player skips the guest pages [P2] (cost 0)

**File:** `e2e/tests/auth/redirects.spec.ts`

Uses player one's saved session.

**Steps:**
1. Open `/login`, `/register`, `/forgot-password` and `/`.
   - expect: the URL ends up on `/home` each time

### 3. Password reset

**Seed:** `e2e/tests/seed.spec.ts`

#### 3.1. The whole reset [P1] (cost 4)

**File:** `e2e/tests/auth/reset-password.spec.ts`

**Steps:**
1. Create a throwaway account. In a guest page open `/forgot-password`, fill its e-mail and submit.
   - expect: "If an account uses this e-mail, a link is on its way. It works for 60 minutes."
2. Read the end of the mail log: `docker exec campuscove-e2e-backend tail -n 40 storage/logs/laravel.log`. Take the last match of `reset-password\?token=([A-Za-z0-9]+)` (64 characters). Wait for it with `expect.poll`.
3. Open `/reset-password?token=<token>`.
   - expect: the token is removed from the address bar
4. Fill "New password" (the only field) and click "Save my new password".
   - expect: "Password updated. Sign in with your new password." and a "Sign in" link
5. Sign in with the new password.
   - expect: the URL is `/home`

#### 3.2. An unknown e-mail gets the same answer [P2] (cost 1)

**File:** `e2e/tests/auth/forgot-password.spec.ts`

**Steps:**
1. Open `/forgot-password`, fill `nobody-<unique>@example.com` and submit.
   - expect: the same message as for a known e-mail, so the page does not say who has an account

#### 3.3. Reset page without a token [P2] (cost 0)

**File:** `e2e/tests/auth/reset-password.spec.ts`

**Steps:**
1. Open `/reset-password`.
   - expect: "This link is incomplete. Ask for a new one."
2. Click "Ask for a new link".
   - expect: the URL is `/forgot-password`

#### 3.4. Expired or used token [P2] (cost 1)

**File:** `e2e/tests/auth/reset-password.spec.ts`

**Steps:**
1. Open `/reset-password?token=` followed by 64 letters `a`, fill a valid new password and submit.
   - expect: "This link has expired or was already used. Ask for a new one."
