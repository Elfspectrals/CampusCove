# Guest pages test plan

## Application overview

Everything a visitor without a session can open: the landing page in English (`/`) and French (`/fr`), the legal pages, the 404 page, the cookie dialog, and the redirects of protected routes. English is the root, French lives under `/fr`. The chosen language is kept in `localStorage` (`cc_locale`).

**Account:** none. Use `test.use({ storageState: { cookies: [], origins: [] } })` in every file of this area.
**Conventions:** read "Rules for the generator" in `specs/README.md` first. Headings and buttons are put in capitals by CSS: match by role and name, not by `innerText`.

Legal slugs: `legal-notice`, `privacy`, `cookies`, `terms`, `sales`, `community`, `accessibility`, `credits`.

## Test scenarios

### 1. Landing page

**Seed:** `e2e/tests/seed.spec.ts`

#### 1.1. English landing shows the game and its two entry buttons [P1]

**File:** `e2e/tests/guest/landing.spec.ts`

**Steps:**
1. Open `/`.
   - expect: the document title is "CampusCove — free multiplayer 3D campus game in your browser"
   - expect: the level 1 heading is "A free 3D town to share with your friends"
   - expect: `<html lang>` starts with `en`
2. Click "Play free".
   - expect: the URL is `/register`
3. Go back to `/` and click "I have an account".
   - expect: the URL is `/login`

#### 1.2. French landing [P1]

**File:** `e2e/tests/guest/landing.spec.ts`

**Steps:**
1. Open `/fr`.
   - expect: the document title is "CampusCove — jeu de campus 3D multijoueur gratuit dans le navigateur"
   - expect: the level 1 heading is "Une ville 3D gratuite à partager avec tes amis"

#### 1.3. Features and questions [P3]

**File:** `e2e/tests/guest/landing.spec.ts`

**Steps:**
1. Open `/`.
   - expect: six feature articles and five `<details>` questions
2. Click the summary of the first question.
   - expect: its answer becomes visible

#### 1.4. No horizontal scroll on a phone [P2]

**File:** `e2e/tests/guest/mobile.spec.ts`

**Steps:**
1. Set the viewport to 375 × 812.
2. Open in turn `/`, `/login`, `/register`, `/legal/terms`, `/settings` and `/nope`.
   - expect: on each page, `document.documentElement.scrollWidth` is not larger than `clientWidth`

### 2. Language

**Seed:** `e2e/tests/seed.spec.ts`

#### 2.1. Switching to French is remembered [P1]

**File:** `e2e/tests/guest/language.spec.ts`

**Steps:**
1. Open `/` and click "Français" in the footer.
   - expect: the URL is `/fr` and `localStorage.cc_locale` is `fr`
2. Open `/`.
   - expect: the visitor is sent to `/fr`
3. Open `/login`.
   - expect: the heading or submit button reads "Connexion"

#### 2.2. A French browser gets the French page [P2]

**File:** `e2e/tests/guest/language.spec.ts`

**Steps:**
1. In a context with `locale: 'fr-FR'` and no storage, open `/legal/terms`.
   - expect: the URL becomes `/fr/legal/terms`
2. Click "English" in the footer.
   - expect: the URL becomes `/legal/terms`

### 3. Legal pages and page metadata

**Seed:** `e2e/tests/seed.spec.ts`

#### 3.1. Every legal page opens in both languages [P1]

**File:** `e2e/tests/guest/legal.spec.ts`

One test per slug (loop over the eight slugs).

**Steps:**
1. Open `/legal/<slug>`.
   - expect: one non-empty level 1 heading, and not "Page not found"
2. With `cc_locale` set to `fr`, open `/fr/legal/<slug>`.
   - expect: one non-empty level 1 heading, and not "Page introuvable"

Do not assert the text of the publisher block of the legal notice: see finding 14 in the README.

#### 3.2. Public pages can be indexed [P2]

**File:** `e2e/tests/guest/seo.spec.ts`

**Steps:**
1. Open `/`, then `/legal/terms`.
   - expect: `meta[name=robots]` starts with `index, follow`
   - expect: `link[rel=canonical]` starts with `https://campus-cove.vercel.app`
   - expect: three `link[rel=alternate][hreflang]`
   - expect: one `script[type="application/ld+json"]` holding valid JSON

#### 3.3. Private pages are not indexed [P2]

**File:** `e2e/tests/guest/seo.spec.ts`

**Steps:**
1. Open `/login`, `/register`, `/settings` and `/nope`.
   - expect: `meta[name=robots]` is `noindex, nofollow` on each

### 4. Cookie dialog

**Seed:** `e2e/tests/seed.spec.ts`

#### 4.1. Cookie choices [P2]

**File:** `e2e/tests/guest/cookies.spec.ts`

**Steps:**
1. Open `/` and click "Manage cookies" in the footer.
   - expect: a dialog with the necessary cookies ticked and disabled, and analytics disabled
   - expect: the buttons "Reject all", "Accept all" and "Save my choices"
2. Press Escape.
   - expect: the dialog is closed
3. Open it again and click "Reject all".
   - expect: the dialog is closed

### 5. Unknown URLs and redirects

**Seed:** `e2e/tests/seed.spec.ts`

#### 5.1. Unknown URL [P1]

**File:** `e2e/tests/guest/not-found.spec.ts`

**Steps:**
1. Open `/nope`.
   - expect: the heading is "Page not found" and the title is "Not found | CampusCove"
2. Click "Back to home".
   - expect: the URL is `/`
3. Open `/fr/nope`.
   - expect: the heading is "Page introuvable"

#### 5.2. Player pages send a guest to the landing page [P1]

**File:** `e2e/tests/guest/guards.spec.ts`

**Steps:**
1. Open in turn `/home`, `/friends`, `/gems`, `/gems/return` and `/game`.
   - expect: the URL ends up as `/` each time

#### 5.3. Admin pages send a guest to sign in [P1]

**File:** `e2e/tests/guest/guards.spec.ts`

**Steps:**
1. Open in turn `/admin/users`, `/admin/shop`, `/admin/shop-skin`, `/admin/inventories`, `/admin/housing`, `/admin/security`, `/admin/planner`, `/admin/editor`, `/admin/npc` and `/NewNation`.
   - expect: the URL ends up on `/login` each time

#### 5.4. Old shop addresses [P3]

**File:** `e2e/tests/guest/guards.spec.ts`

**Steps:**
1. Open `/shop`, then `/shop-skin`.
   - expect: the URL is `/`
2. With `cc_locale` set to `fr`, open `/fr/shop-skin`.
   - expect: the URL is `/fr`

#### 5.5. Settings are open to guests [P2]

**File:** `e2e/tests/guest/guards.spec.ts`

**Steps:**
1. Open `/settings`.
   - expect: the URL stays `/settings` and the six style radios are shown

#### 5.6. Mobile menu of a guest [P3]

**File:** `e2e/tests/guest/mobile.spec.ts`

**Steps:**
1. With a 375 px wide viewport, open `/settings` and click "Open menu".
   - expect: a menu with Home and Settings
2. Click "Close menu".
   - expect: the menu is gone
