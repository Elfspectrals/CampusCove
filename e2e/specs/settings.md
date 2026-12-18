# Settings test plan

## Application overview

`/settings` is open to everyone, signed in or not: style of the site, language, and key bindings. Everything is saved in the browser (`cc.theme`, `cc_locale`, `cc_keybindings`), so a new context always starts from the defaults.

**Account:** none (guest context).

## Test scenarios

### 1. Style

**Seed:** `e2e/tests/seed.spec.ts`

#### 1.1. Pick a style and keep it [P1]

**File:** `e2e/tests/settings/theme.spec.ts`

One test that loops over the six styles.

| Radio | `cc.theme` and `html[data-theme]` |
|---|---|
| Graphite lobby | `lobby` (default) |
| Arcade | `arcade` |
| Comic | `bd` |
| Tactical HUD | `tactical` |
| Console | `console` |
| Fireside | `cosy` |

**Steps:**
1. Open `/settings`.
   - expect: "Graphite lobby" is checked
2. Pick each other style.
   - expect: `html[data-theme]` has the value of the table, and `localStorage["cc.theme"]` too
3. Reload with the last one.
   - expect: the style is still applied and its radio is checked

### 2. Key bindings

**Seed:** `e2e/tests/seed.spec.ts`

#### 2.1. Change a key [P1]

**File:** `e2e/tests/settings/keybindings.spec.ts`

**Steps:**
1. Open `/settings` and click the button "Inventory: E. Change".
   - expect: it reads "Press…"
2. Press `I`.
   - expect: the button is now "Inventory: I. Change"
   - expect: `localStorage.cc_keybindings` holds `KeyI`
3. Reload.
   - expect: the button is still "Inventory: I. Change"

#### 2.2. Take a key used elsewhere [P2]

**File:** `e2e/tests/settings/keybindings.spec.ts`

**Steps:**
1. Open `/settings`, click "Inventory: E. Change" and press `M`.
   - expect: a message says M was taken from “Map”
   - expect: Map now shows "add a key"

#### 2.3. Mouse buttons are kept for Use and Punch [P3]

**File:** `e2e/tests/settings/keybindings.spec.ts`

**Steps:**
1. Open `/settings`, click "Inventory: E. Change", then press a mouse button.
   - expect: "Mouse buttons only go on Use and Punch."

#### 2.4. Back to the default keys [P2]

**File:** `e2e/tests/settings/keybindings.spec.ts`

**Steps:**
1. Change the inventory key to `I`, then click "Restore default keys".
   - expect: "Default keys restored." and the button "Inventory: E. Change"

### 3. Language

**Seed:** `e2e/tests/seed.spec.ts`

#### 3.1. Change the language on an app page [P2]

**File:** `e2e/tests/settings/language.spec.ts`

**Steps:**
1. Open `/settings` and click "Français" in the footer.
   - expect: the URL is still `/settings`, the heading is "Paramètres", and `cc_locale` is `fr`
2. Reload.
   - expect: the page is still in French
