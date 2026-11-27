# Notification popup browser verification

This folder contains reusable browser-test helpers and the evidence matrix for the authenticated lifecycle run. The test was driven in the browser-testing notebook using Clerk's `signInClerkUser` helper; no Clerk UI, API mocking, broadcast notifications, or real orders were used.

## Reuse

`notification-popups.browser.mjs` exports helpers for:

- programmatic sign-in with a newly generated `@example.com` identity;
- observing actual `GET /api/notifications` requests;
- counting toast insertions in the notifications live region;
- inserting only recipient-scoped customer/chef notifications; and
- deleting explicitly tracked test rows after a prior SELECT review.

Import or paste these helpers into the browser-testing notebook and pass its injected `newBrowserContext`, `signInClerkUser`, `query`, and `nanoid` functions. The file contains no credentials, Clerk tokens, cookies, or saved browser state. It is a helper module, not a standalone Playwright runner.

## Blocked-storage regression

`storage-errors.browser.mjs` adds scoped `SecurityError` fault injection, counters
proving the error paths ran, a failed-save assertion, and completed-poll dedupe
assertions. Use only fresh test accounts/contexts. It patches `Storage` methods
only for that account's notification preference/watermark keys; it does not block
Clerk storage, intercept notifications, or change application preference logic.
This is deterministic fault injection, not a test of browser privacy settings.

Run in the authenticated browser notebook:

1. Sign in a fresh customer using `signInFreshClerkUser` and wait for a successful
   notification response/baseline. Open the notification bell.
2. Install `blockNotificationStorage(page, { userId, local: true })`, then call
   `assertFailedPreferenceSave(page)`. Require the exact save error, a still-on
   checkbox, attempted blocked reads/writes, and unchanged stored preference.
   Close/reopen the bell and confirm it is still on. Restore the shim with
   `page.evaluate(() => window.__notificationStorageFault.restore())`. Confirm
   normal off/on saves work again and only the fresh user's key is affected.
3. For session storage, open a fresh page in the authenticated context. Before
   navigation, install the session fault persistently using `page.addInitScript`
   with `storageFaultScript` and `{ userId, session: true }`. This ensures the
   first watermark read fails as well as writes; do not install after baseline.
   Watch for page errors. Wait for a real successful notification baseline.
4. Install `watchToastInsertions` for a unique title, insert one recipient-only
   notification with `seedCustomerNotification`, and observe exactly one toast
   after a real poll. Call `assertNoToastReplay` for two completed polls. Require
   session read/write fault counters >0 and an absent saved watermark.
5. Navigate via an SPA link and repeat one poll: the mounted listener's in-memory
   watermark must still prevent replay. Reload with the persistent fault still
   active; install the observer before app initialization (via `addInitScript`)
   to verify no history burst, then insert a new unique notification and require
   one fresh toast and no replay on a further poll.
6. SELECT/review then delete only the notification IDs and state rows belonging
   to these fresh identities. Close contexts to discard persistent init scripts.
   Never commit cookies, sign-in links, auth state, or generated account details.

### Reload limitations

With session storage blocked, deduplication lives only in the mounted listener.
SPA navigation retains it, but a full reload, tab closure, sign-out, or listener
remount loses it. On the next mount the first successful response establishes a
new baseline: existing history does **not** replay, including notifications that
arrived between mounts. Only later notifications produce popups. This is not a
cross-tab or durable delivery guarantee.

With local storage blocked, preference reads default to enabled and failed writes
show the save error; there is no memory-only saved preference. An existing saved
off value is not overwritten by a failed write, but cannot be honored while
reads are blocked. Once storage is accessible again it can be read normally.
Account-scoped preferences are intentionally unchanged by this test work.

## Mute an already-visible alert

Run `runMuteVisibleNotificationCheck({ newBrowserContext, signInClerkUser,
query, nanoid })` from `mute-visible.browser.mjs` as a background authenticated
browser notebook job and wait for its full result. It creates its own disposable
account/context, waits for a successful API baseline and saved watermark, then
seeds one recipient-only notification. After observing the actual open popup,
it opens the bell and disables **Pop-up alerts** before the 9-second timeout.
It requires prompt closure and visual removal, with total lifetime below 6
seconds to rule out natural expiry.

The check asserts saved `off`, reopens the bell, and re-enables through a real
poll without replay in the same document. It mutes again, reloads to confirm
persistence, and enables alerts again. A pre-mount observer counts open transitions (including
reopening the same element) so transient replay cannot escape detection. Two
later completed, real responses must still contain the event without replaying
it. No responses, authentication, visibility, or timers are mocked.

The runner closes its context in `finally`, SELECT-reviews the exact tracked
non-broadcast row and owner, deletes that row and the disposable account's
notification state, and asserts zero scoped rows remain even after failure.
Do not pass existing identities or commit generated account details.

See [mute-visible-evidence.md](./mute-visible-evidence.md) for the executed
regression's timing, persistence, no-replay, and cleanup results.

## Evidence

### Account-key isolation

Run `runAccountKeyIsolationCheck({ newBrowserContext, signInClerkUser, query,
nanoid })` from `account-key.browser.mjs` as a background authenticated notebook
job and await its full result. A separate setup context provisions another
disposable identity and closes before the scenario. Both scenario tabs share
one same-origin context and remain signed in as the current fresh identity.

With the current preference explicitly off, tab A writes the other identity's
key to on using real `localStorage.setItem`. The peer must receive a trusted
native event, while both checkboxes and the current saved preference stay off.
A recipient-only fixture must be consumed silently across two new successful
polls per tab. The runner then enables the current preference, writes the other
key off, and requires one fresh toast per tab with no replay or duplication
across further successful polls. Both phases check identity and document
continuity. No auth-switch race, response interception, storage-event dispatch,
or visibility simulation is involved.

The runner closes its contexts in `finally`, reviews exact owned notification
IDs and recipient ownership, deletes only those rows and the two disposable
identities' notification state, and verifies cleanup. Context closure discards
test storage; Clerk identities themselves are not deleted.
See [account-key-evidence.md](./account-key-evidence.md) for the live run.

### Same-account cross-tab changes

Run `runCrossTabNotificationCheck({ newBrowserContext, signInClerkUser, query,
nanoid })` from `cross-tab.browser.mjs` as a background authenticated browser
notebook job and await its full result. It owns two pages in one fresh context
and one disposable customer identity. Both pages establish live baselines before
the check changes Pop-up alerts through tab A's UI. Tab B's already-mounted
checkbox must update, with a trusted native localStorage event and no reload.

A later recipient-only notification must be fetched and consumed silently in
both tabs across repeated successful polls. Re-enabling in A must update B and
remain silent through another live poll. A subsequent new event must toast once
in each tab and not duplicate. The observer captures transient and grouped
toasts, not just what happens to remain visible at assertion time.

Pages are brought forward to obtain live polls; no storage events, visibility
states, successful responses, or authentication are mocked. This does not claim
native background-tab polling coverage. The runner's `finally` closes the
context, reviews exact fixture ownership, deletes all its tracked non-broadcast rows
and disposable notification state, and verifies zero scoped rows remain.
Disposable Clerk identities are not deleted, consistent with the other runners.
See [cross-tab-evidence.md](./cross-tab-evidence.md) for the completed live run.

The runner also issues a rapid **A off → B on → A off** UI burst without
waiting for peer convergence or polls between actions (maximum three seconds).
It requires the exact native storage-event sequence in each recipient tab,
including changed old/new values, so a no-op checkbox action cannot pass.
Both mounted checkboxes and their saved preferences must finish off. A later
recipient-only fixture must appear in two successful live polls per tab and
advance each watermark without adding any toast. The final preference is checked
again after those polls; the same exact-owned-fixture cleanup covers this event.
See [rapid-cross-tab-evidence.md](./rapid-cross-tab-evidence.md) for the rapid-run results.

From that confirmed muted state, the runner also performs the inverse rapid
**A on → B off → A on** burst, again without intermediate convergence or poll
waits and within three seconds. A must receive exactly [off], and B [on, on],
with trusted native localStorage events and changed old/new values. Both
mounted checkboxes and saved values must converge to on without reloading.
Each tab then completes a live poll containing muted history without replay.
Only then is a new recipient-only fixture seeded: each tab must insert exactly
one matching toast and remain unduplicated through another successful poll.
The `rapidEnabled` report records this phase; the same fresh identity/context
and exact owned-row cleanup cover all four fixtures.

See [`evidence-matrix.md`](./evidence-matrix.md). Screenshot IDs reference the browser tool's automatically captured evidence. The browser tool exposes those screenshots as observation attachments but does not provide a supported path to export them to `generated-artifacts/`; no screenshot files were fabricated or manually captured.

## Connection recovery checks

### Muted during an outage

Run `runMutedNotificationRecoveryChecks({ newBrowserContext, signInClerkUser,
query, nanoid })` from `recovery.browser.mjs` as a background notebook job.
It owns a separate fresh account/context and establishes a successful baseline,
then switches Pop-up alerts off through the notification bell. GET-only HTTP
500 failures are installed before two recipient-only events are seeded.
After restoring real fetching, both rows must be received and advance the
watermark without individual or grouped popups. A later completed poll must
also remain silent. Re-enabling through the UI must not replay those events,
including on another completed poll. A third, later event must appear exactly
once and remain unduplicated across two further completed polls.

The runner checks the saved off/on preference, observes transient toast
insertions, and never mocks successful responses or authentication. Its
`finally` closes its context, SELECT-reviews the exact owned non-broadcast
customer rows, deletes those rows and the fresh user's notification state,
and verifies zero scoped rows remain, even after an assertion failure.

### Failure before the first baseline

`recovery.browser.mjs` also exports a self-contained initial-load runner:

```js
await runInitialNotificationRecoveryChecks({
  newBrowserContext, signInClerkUser, query, nanoid,
});
```

Run it as a background notebook job. It runs HTTP 500 and aborted-GET cases
sequentially, returning an array of per-mode reports. Each case creates and
closes its own fresh context and disposable identity and installs its GET-only
failure route **before sign-in**. The aborted case uses `route.abort("failed")`
and requires transport errors rather than HTTP error responses.
Two recipient-scoped historical rows are seeded while fetching is blocked.
The check requires two failed requests, zero successful responses, and no saved
watermark before restoring real fetching. The first success must contain both
historical rows and persist their baseline without individual or grouped
history toasts, including on a later completed poll. A third, later row must
appear once and remain unduplicated across two more completed polls.

Each case's `finally` closes the context, reviews and deletes all three recorded
non-broadcast rows, removes the disposable identity's notification state, and
asserts no owned rows remain, including on assertion failure. No existing
identity or saved browser state is accepted. Successful responses are never
mocked. This checks the listener's uninitialized state, unlike the post-baseline
outage checks below.

### Failure after an established baseline

`recovery.browser.mjs` exports `runNotificationRecoveryChecks` and a response
observer. Create two **new, disposable** Clerk identities with
`signInFreshClerkUser`, each in a separate browser context, then call:

```js
await runNotificationRecoveryChecks({
  pageA, pageB,
  userA: identityA.id,
  userB: identityB.id,
  query, nanoid,
});
```

Use a background notebook job: the natural 25-second polling intervals make the
whole check longer than the notebook's 45-second foreground execution limit.
Wait for the job's result before closing the pages or ending the test session.
The module is a notebook helper, not a standalone Node/Playwright runner.

The runner checks native browser-context offline/online recovery, GET-only
HTTP 500 failures, and GET-only transport aborts. Only failure responses are
injected; successful responses always come from the real API. It verifies:

- successful baselines before seeding fresh events;
- B remains live while A cannot fetch;
- A receives its own fresh event exactly once after recovery;
- subsequent successful polls do not replay history or duplicate the alert;
- neither account receives the other's seeded rows or toasts; and
- reloading A after recovery does not replay any seeded events.

It records seven non-broadcast customer-only notification IDs, reviews their
ownership before deletion, and checks zero notification and notification-state
rows remain in `finally`. Never pass existing customer identities: state cleanup
is scoped to the two disposable identities. The caller owns browser contexts and
must close them after the result. If the notebook itself is interrupted, restore
online mode/remove routes and review/delete only the exact recorded test rows;
do not delete by title prefix or broad user patterns.
## In-flight account switch

`account-switch.browser.mjs` exports `runNotificationAccountSwitchCheck`.
Unlike the recovery check, this keeps **one page and document** alive while
signing out A and signing in B. It fetches a real A response upstream using
`route.fetch()`, holds delivery, switches accounts, then releases that response.
No successful response body or authentication state is mocked.

Setup in the authenticated browser notebook:

1. Provision fresh disposable B in a temporary context using
   `signInFreshClerkUser`. Retain its actual ID and email privately, then close
   that setup context. Obtain one `signInClerkUser` URL for that same B identity
   and extract its `ticket` query parameter privately.
2. Sign in fresh A in the test page. Pass A's and B's actual IDs, `query`, and
   `nanoid` to the runner. Do not substitute a placeholder for B's ID.
3. Supply this callback (the ticket stays only in notebook memory):

   ```js
   switchAccount: async ({ page, assertSignedOut }) => {
     await page.evaluate(() => window.Clerk.signOut(async () => {}));
     await assertSignedOut();
     await page.evaluate(async (ticket) => {
       const attempt = await window.Clerk.client.signIn.create({
         strategy: "ticket", ticket,
       });
       if (attempt.status !== "complete") throw new Error("B sign-in incomplete");
       await window.Clerk.setActive({ session: attempt.createdSessionId });
     }, bTicket);
   }
   ```

4. Run as a background notebook job and await the full result. Preserve the
   exact exception message/stack if it fails; do not replace errors with a
   generic label. Close the context only after cleanup finishes.

The callback overload of Clerk sign-out suppresses redirect. The runner checks
the signed-out state, B's identity, and an unchanged document marker. Navigating
to B's sign-in URL would discard the pending fetch and is not an equivalent test.

The runner accepts either delivery of A's body or an explicit `requestfailed`
event for **that exact held request** when React Query cancels it on unmount.
It reports which path occurred. A cancellation pass does not prove handling of
an uncancellable response. In both paths B must receive one freshly seeded toast
after release, A must produce zero toasts, and two further completed polls must
not leak or duplicate alerts.

Only two recipient-scoped, non-broadcast rows are seeded. The runner reviews
the exact recorded IDs/owners before deletion and asserts zero remaining rows
and notification-state rows for these two disposable identities in `finally`.
It restores routes and disconnects observers. The caller closes contexts; Clerk
identities are not deleted. Never pass existing customer accounts.

See [account-switch-evidence.md](./account-switch-evidence.md) for the observed
outcome and the distinction between cancellation and late-body delivery.
