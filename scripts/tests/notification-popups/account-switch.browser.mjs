import assert from "node:assert/strict";
import { seedCustomerNotification } from "./notification-popups.browser.mjs";
import { observeRecoveryPolls } from "./recovery.browser.mjs";

const pollUrl = /\/api\/notifications(?:\?.*)?$/;
const contains = (data, id) => data.notifications?.some((row) => row.id === id);
async function until(predicate, message, timeout = 90_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.fail(message);
}

/**
 * Fresh disposable accounts only. switchAccount must perform real Clerk sign-out
 * and B sign-in in this same page WITHOUT navigation/reload or auth mocks.
 * It receives assertSignedOut, which MUST be called between those two actions.
 * Keeping the document alive ensures this tests a late response, not a request
 * discarded by navigation. Caller owns account provisioning and context closure.
 */
export async function runNotificationAccountSwitchCheck({
  page, userA, userB, switchAccount, query, nanoid,
}) {
  assert.notEqual(userA, userB);
  assert.equal(await page.evaluate(() => window.Clerk?.user?.id), userA);
  const context = page.context();
  const prefix = `account-switch-${nanoid(10)}`;
  const titles = [`${prefix}-A-delayed`, `${prefix}-B-fresh`];
  const owned = [];
  const polls = observeRecoveryPolls(page);
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let held, heldRequest, delivered = false, routeError, handlerDone;
  let cancelled = false;
  const onFailed = (request) => {
    if (request === heldRequest) cancelled = true;
  };
  page.on("requestfailed", onFailed);
  let armed = false, signedOut = false;
  const seed = async (user, title) => {
    const row = await seedCustomerNotification(query, {
      clerkUserId: user, title, body: title,
    });
    owned.push(row);
    return row;
  };
  const handler = async (route) => {
    if (route.request().method() !== "GET" || !armed) return route.continue();
    armed = false;
    heldRequest = route.request();
    handlerDone = (async () => {
      // Fetch upstream now with A's original credentials; only delay delivery.
      const response = await route.fetch();
      assert.equal(response.status(), 200);
      const payload = await response.json();
      assert.ok(contains(payload, owned[0].id), "Held real response must contain A's seed");
      held = payload;
      await gate;
      try {
        await route.fulfill({ response });
        delivered = true;
      } catch (error) {
        // React Query consumes AbortSignal and may cancel A on unmount.
        // Only a failure event for THIS request permits the cancellation path.
        if (!cancelled) throw error;
      }
    })().catch((error) => { routeError = error; });
    await handlerDone;
  };
  try {
    await page.reload();
    await until(() => polls.successes.length > 0, "A needs a real successful baseline");
    await page.evaluate(({ marker, titles }) => {
      window.__accountSwitch = { marker, hits: Object.fromEntries(titles.map(t => [t, 0])) };
      const seen = new WeakSet();
      window.__accountSwitchObserver = new MutationObserver(() => {
        for (const item of document.querySelectorAll(
          '[role="region"][aria-label="Notifications (F8)"] li',
        )) {
          if (seen.has(item)) continue;
          const matches = titles.filter(title => item.textContent.includes(title));
          if (!matches.length) continue;
          seen.add(item);
          for (const title of matches) window.__accountSwitch.hits[title]++;
        }
      });
      window.__accountSwitchObserver.observe(document.body, {
        subtree: true, childList: true, characterData: true,
      });
    }, { marker: prefix, titles });
    await page.route(pollUrl, handler);
    const delayed = await seed(userA, titles[0]);
    armed = true;
    await until(() => held || routeError, "A's natural poll must be held");
    if (routeError) throw routeError;
    assert.ok(!polls.successes.some(data => contains(data, delayed.id)),
      "A's fresh response must not reach the browser before switching");
    await switchAccount({
      page,
      assertSignedOut: async () => {
        await page.waitForFunction(() => window.Clerk?.loaded && !window.Clerk.user);
        signedOut = true;
      },
    });
    assert.ok(signedOut, "Must observe a genuine signed-out state between accounts");
    assert.equal(page.context(), context);
    assert.equal(await page.evaluate(() => window.Clerk?.user?.id), userB);
    assert.equal(await page.evaluate(() => window.__accountSwitch?.marker), prefix,
      "Account switch must retain the document and pending request");
    const bStart = polls.successes.length;
    await until(() => polls.successes.length > bStart, "B must establish a real baseline");
    assert.ok(polls.successes.slice(bStart).every(data => !contains(data, delayed.id)));
    release();
    await until(() => delivered || cancelled || routeError, "Held A response must be released");
    if (routeError) throw routeError;
    await handlerDone;
    if (routeError) throw routeError;
    await until(() => cancelled || polls.successes.some(data => contains(data, delayed.id)),
      "Require either delivery of A's late body or explicit cancellation of that request");
    const fresh = await seed(userB, titles[1]);
    const hits = () => page.evaluate(() => window.__accountSwitch.hits);
    await until(async () => (await hits())[titles[1]] === 1,
      "B must receive its own fresh alert after A's response is released");
    assert.ok(polls.successes.some(data => contains(data, fresh.id) && !contains(data, delayed.id)));
    const afterFresh = polls.successes.length;
    await until(() => polls.successes.length >= afterFresh + 2,
      "Require two further completed polls to detect late leaks or duplicates");
    assert.deepEqual(await hits(), { [titles[0]]: 0, [titles[1]]: 1 });
    assert.equal(await page.evaluate(() => window.Clerk?.user?.id), userB);
    return { heldRealResponse: true,
      responseOutcome: cancelled ? "cancelled-on-unmount" : "delivered-after-switch",
      sameDocument: true, aToastCount: 0, bToastCount: 1, subsequentPolls: 2 };
  } finally {
    release();
    // Restore routing even when a test assertion fails.
    if (handlerDone) await handlerDone;
    await page.unroute(pollUrl, handler);
    page.off("requestfailed", onFailed);
    await page.evaluate(() => window.__accountSwitchObserver?.disconnect()).catch(() => {});
    await polls.stop();
    const ids = owned.map(row => row.id);
    const selected = (await query(
      `SELECT id,recipient_clerk_user_id,broadcast FROM notifications WHERE id=ANY($1::int[])`,
      [ids],
    )).rows;
    assert.equal(selected.length, ids.length);
    for (const row of selected) {
      assert.equal(row.broadcast, false);
      assert.equal(row.recipient_clerk_user_id,
        owned.find(ownedRow => ownedRow.id === row.id)?.recipient_clerk_user_id);
    }
    await query(
      `DELETE FROM notifications WHERE id=ANY($1::int[]) AND broadcast=false
       AND recipient_clerk_user_id=ANY($2::text[])`, [ids, [userA, userB]],
    );
    await query(`DELETE FROM notification_state WHERE clerk_user_id=ANY($1::text[])`,
      [[userA, userB]]);
    assert.equal((await query(`SELECT id FROM notifications WHERE id=ANY($1::int[])`, [ids])).rows.length, 0);
    assert.equal((await query(
      `SELECT clerk_user_id FROM notification_state WHERE clerk_user_id=ANY($1::text[])`,
      [[userA, userB]],
    )).rows.length, 0);
  }
}
