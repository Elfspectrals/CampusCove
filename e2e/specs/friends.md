# Friends test plan

## Application overview

`/friends`: send a request with a username and a handle (the number after `#`), answer requests, block, report, remove, and invite with a link. Tabs: All, Online, Pending.

**Accounts:** two throwaway accounts per test (`newAccount()` twice, cost 2 of the 10 requests a minute), each in its own browser context. Do not befriend player one and player two here: the game tests count on them being strangers. Scenarios 1.x need only player one's saved session.

## Test scenarios

### 1. Sending a request

**Seed:** `e2e/tests/seed.spec.ts`

#### 1.1. Checks on the form [P1]

**File:** `e2e/tests/friends/send-request.spec.ts`

**Steps:**
1. As player one, open `/friends`.
   - expect: "Send request" is disabled while a field is empty
2. Fill "Username" with `ghost` and "Handle" with `abcd`, then send.
   - expect: "The handle is a number from 0 to 9999, as shown on their profile"
3. Fill a username nobody has and the handle `1234`, then send.
   - expect: "User not found. Check username and handle."
4. Fill player one's own username and handle, then send.
   - expect: "You cannot add yourself."

#### 1.2. The same request twice [P2]

**File:** `e2e/tests/friends/send-request.spec.ts`

**Steps:**
1. As account A, send a request to account B, then send it again.
   - expect: "Request already pending."
2. Open the Pending tab.
   - expect: account B with "Waiting for a reply" and a "Cancel" button
3. Click "Cancel".
   - expect: account B is no longer listed

### 2. Answering a request

**Seed:** `e2e/tests/seed.spec.ts`

#### 2.1. Accept [P1]

**File:** `e2e/tests/friends/answer-request.spec.ts`

**Steps:**
1. As A, send a request to B. As B, open `/friends` and the Pending tab.
   - expect: A with "Wants to be your friend" and the buttons Accept, Decline, Block and Report
2. Click "Accept", then open the All tab.
   - expect: A is listed as Offline
3. As A, reload `/friends`.
   - expect: B is listed

#### 2.2. Decline [P2]

**File:** `e2e/tests/friends/answer-request.spec.ts`

**Steps:**
1. As A, send a request to B. As B, decline it.
   - expect: A is gone from Pending, and from All

#### 2.3. Block [P1]

**File:** `e2e/tests/friends/answer-request.spec.ts`

**Steps:**
1. As A, send a request to B. As B, click "Block".
   - expect: A is gone from Pending
2. As A, reload and send a request to B again.
   - expect: "Cannot send request."

Finding 6 of the README (a blocked player can undo the block through the API) is a bug: do not write a test that expects it.

#### 2.4. Report a player [P2]

**File:** `e2e/tests/friends/report.spec.ts`

**Steps:**
1. As A, send a request to B. As B, open Pending and click "Report".
   - expect: a dialog with six reasons and a details field
2. Pick a reason, write some details and send.
   - expect: "Thanks — the report was sent to moderation."

### 3. Friends list and invitations

**Seed:** `e2e/tests/seed.spec.ts`

#### 3.1. Remove a friend [P2]

**File:** `e2e/tests/friends/remove.spec.ts`

**Steps:**
1. Make A and B friends. As A, click "Remove" on B.
   - expect: B is gone at once (there is no confirmation)
2. As B, reload.
   - expect: A is gone too

#### 3.2. Invite link [P2]

**File:** `e2e/tests/friends/invite.spec.ts`

**Steps:**
1. As player one, open `/friends`.
   - expect: the invite panel shows a link holding `/register?ref=` and a code, and the rewards 500 and 200 coins
2. Open that link as a guest.
   - expect: the invite field of the register form holds the same code
