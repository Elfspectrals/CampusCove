# Gems shop test plan

## Application overview

`/gems` lists the gem packs and the player's orders. Stripe is off in this stack, so nothing can be bought: the page must say so and keep the buttons disabled. `/gems/return` is the page shown after a payment.

**Account:** player one's saved session. Nothing is changed.

## Test scenarios

### 1. Shop closed

**Seed:** `e2e/tests/seed.spec.ts`

#### 1.1. Packs are shown and cannot be bought [P1]

**File:** `e2e/tests/gems/gems.spec.ts`

**Steps:**
1. Open `/gems`.
   - expect: the title is "Gems | CampusCove"
   - expect: a status that says the gem shop demo is off and no real-money sale is open
   - expect: four packs: 100 (€1.99), 300 (€4.99), 650 (€9.99) and 1,400 (€19.99)
   - expect: every "Buy" button is disabled
   - expect: a "Your orders" section

#### 1.2. Unknown order on the return page [P2]

**File:** `e2e/tests/gems/return.spec.ts`

**Steps:**
1. Open `/gems/return?order=00000000-0000-0000-0000-000000000000&result=success`.
   - expect: "This order does not exist or belongs to another account."
2. Click "Back to the gem shop".
   - expect: the URL is `/gems`
