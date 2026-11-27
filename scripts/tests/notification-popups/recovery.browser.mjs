import assert from "node:assert/strict";
import {
  seedCustomerNotification,
  signInFreshClerkUser,
} from "./notification-popups.browser.mjs";

const isPoll = (request) =>
  request.method() === "GET" &&
  new URL(request.url()).pathname === "/api/notifications";
const pollUrl = /\/api\/notifications(?:\?.*)?$/;

/** Observe successful real responses, not just outgoing requests. */
export function observeRecoveryPolls(page) {
  const successes = [];
  const failures = [];
  const pending = new Set();
  const onResponse = (response) => {
    if (!isPoll(response.request())) return;
    const task = (async () => {
      if (!response.ok()) {
        failures.push({ status: response.status() });
        return;
      }
      successes.push(await response.json());
    })().catch((error) => failures.push({ error: String(error) }));
    pending.add(task);
    void task.finally(() => pending.delete(task));
  };
  const onFailed = (request) => {
    if (isPoll(request)) failures.push({ error: request.failure()?.errorText });
  };
  page.on("response", onResponse);
  page.on("requestfailed", onFailed);
  return {
    successes, failures,
    async stop() {
      page.off("response", onResponse);
      page.off("requestfailed", onFailed);
      await Promise.all(pending);
    },
  };
}

async function until(predicate, message, timeout = 90_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.fail(message);
}

async function watchTitles(page, titles) {
  await page.evaluate((values) => {
    window.__recoveryObserver?.disconnect();
    const seen = new WeakSet();
    window.__recoveryHits = Object.fromEntries(values.map((title) => [title, 0]));
    const scan = () => {
      const items = document.querySelectorAll(
        '[role="region"][aria-label="Notifications (F8)"] li',
      );
      for (const item of items) {
        if (seen.has(item)) continue;
        const matches = values.filter((title) => item.textContent.includes(title));
        if (!matches.length) continue;
        seen.add(item);
        for (const title of matches) window.__recoveryHits[title]++;
      }
    };
    // Existing items are history for this observation, not new insertions.
    for (const item of document.querySelectorAll('[role="region"] li')) seen.add(item);
    window.__recoveryObserver = new MutationObserver(scan);
    window.__recoveryObserver.observe(document.body, {
      subtree: true, childList: true, characterData: true,
    });
  }, titles);
}

const hits = (page) => page.evaluate(() => window.__recoveryHits);
const contains = (payload, id) =>
  payload.notifications?.some((notification) => notification.id === id);

/**
 * A separate disposable account with an established baseline. Only failing
 * GETs are injected; preference changes use the actual UI and recovery is live.
 */
export async function runMutedNotificationRecoveryChecks({
  newBrowserContext, signInClerkUser, query, nanoid,
}) {
  const context = await newBrowserContext();
  const page = await context.newPage();
  const polls = observeRecoveryPolls(page);
  const owned = [];
  let userId;
  let intercepted = 0;
  const prefix = `muted-recovery-${nanoid(10)}`;
  const titles = [`${prefix}-outage-one`, `${prefix}-outage-two`,
    `${prefix}-fresh`, "2 new notifications", "3 new notifications"];
  const silent = Object.fromEntries(titles.map((title) => [title, 0]));
  const routeHandler = async (route) => {
    if (!isPoll(route.request())) return route.continue();
    intercepted++;
    await route.fulfill({
      status: 500, contentType: "application/json",
      body: JSON.stringify({ error: "Intentional muted notification outage" }),
    });
  };
  const watermark = () => page.evaluate((id) =>
    sessionStorage.getItem(`cnd-notification-popup-last:${id}`), userId);
  const seed = async (title) => {
    const row = await seedCustomerNotification(query, {
      clerkUserId: userId, title, body: title,
    });
    owned.push({ ...row, title });
    return row;
  };
  try {
    const identity = await signInFreshClerkUser({
      page, signInClerkUser, nanoid, firstName: "Muted", lastName: "Recovery",
    });
    userId = identity.id;
    await until(async () => polls.successes.length > 0 && await watermark() !== null,
      "The disposable account must establish a real baseline");
    await page.getByRole("button", { name: "Notifications", exact: true }).first().click();
    const toggle = page.getByTestId("toggle-notification-popups");
    await toggle.uncheck();
    assert.equal(await toggle.isChecked(), false);
    assert.equal(await page.evaluate((id) =>
      localStorage.getItem(`cnd-notification-popups:${id}`), userId), "off");
    await watchTitles(page, titles);
    await page.route(pollUrl, routeHandler);
    const beforeFailure = polls.failures.length;
    await until(() => intercepted >= 1 && polls.failures.length > beforeFailure,
      "A real failed GET must establish the outage before seeding");
    const outageWatermark = await watermark();
    const beforeOutage = polls.successes.length;
    const history = [await seed(titles[0]), await seed(titles[1])];
    const failuresAfterSeed = polls.failures.length;
    await until(() => polls.failures.length > failuresAfterSeed,
      "Fetching must still fail with outage events pending");
    assert.equal(polls.successes.length, beforeOutage);
    assert.equal(await watermark(), outageWatermark);
    assert.deepEqual(await hits(page), silent);

    await page.unroute(pollUrl, routeHandler);
    await until(() => polls.successes.slice(beforeOutage).some((data) =>
      history.every((row) => contains(data, row.id))),
    "Real recovery must fetch both outage events while muted");
    await until(async () => Number(await watermark()) >= history[1].id,
      "Muted recovery must advance the watermark");
    const recoveredPolls = polls.successes.length;
    await until(() => polls.successes.length > recoveredPolls,
      "A subsequent completed poll must remain silent while muted");
    assert.equal(await toggle.isChecked(), false);
    assert.deepEqual(await hits(page), silent, "Muted recovery must never show a popup");

    await toggle.check();
    assert.equal(await toggle.isChecked(), true);
    assert.equal(await page.evaluate((id) =>
      localStorage.getItem(`cnd-notification-popups:${id}`), userId), "on");
    const enabledPolls = polls.successes.length;
    await until(() => polls.successes.length > enabledPolls,
      "Re-enabling must stay silent through another real poll");
    assert.deepEqual(await hits(page), silent, "Enabling must not replay outage history");

    const fresh = await seed(titles[2]);
    const beforeFresh = polls.successes.length;
    await until(() => polls.successes.slice(beforeFresh).some((data) => contains(data, fresh.id)),
      "A real response must contain the later event");
    await until(async () => (await hits(page))[titles[2]] === 1,
      "The later event must produce one popup");
    const deliveredPolls = polls.successes.length;
    await until(() => polls.successes.length >= deliveredPolls + 2,
      "Two completed polls must not duplicate the later event");
    assert.deepEqual(await hits(page), { ...silent, [titles[2]]: 1 });
    return {
      mode: "muted-http-500", intercepted,
      successfulPolls: polls.successes.length, hits: await hits(page),
    };
  } finally {
    try {
      await polls.stop();
      await context.close();
    } finally {
      const ids = owned.map((row) => row.id);
      const selected = (await query(
        `SELECT id,recipient_clerk_user_id,recipient_chef_id,broadcast
         FROM notifications WHERE id=ANY($1::int[])`, [ids],
      )).rows;
      assert.equal(selected.length, ids.length);
      for (const row of selected) {
        assert.equal(row.broadcast, false);
        assert.equal(row.recipient_chef_id, null);
        assert.equal(row.recipient_clerk_user_id, userId);
      }
      await query(
        `DELETE FROM notifications WHERE id=ANY($1::int[]) AND broadcast=false
         AND recipient_clerk_user_id=$2 AND recipient_chef_id IS NULL`,
        [ids, userId ?? null],
      );
      if (userId) await query(
        `DELETE FROM notification_state WHERE clerk_user_id=$1`, [userId],
      );
      assert.equal((await query(
        `SELECT id FROM notifications WHERE id=ANY($1::int[])`, [ids],
      )).rows.length, 0);
      if (userId) assert.equal((await query(
        `SELECT clerk_user_id FROM notification_state WHERE clerk_user_id=$1`, [userId],
      )).rows.length, 0);
    }
  }
}

/**
 * Owns a fresh context so neither React Query data nor a saved watermark can
 * establish a baseline before the failure route is installed. Run in a
 * background notebook job; successful responses are never mocked.
 */
export async function runInitialNotificationRecoveryChecks(helpers) {
  const reports = [];
  for (const mode of ["http-500", "aborted-get"]) {
    reports.push(await runInitialNotificationRecoveryMode({ ...helpers, mode }));
  }
  return reports;
}

async function runInitialNotificationRecoveryMode({
  newBrowserContext, signInClerkUser, query, nanoid, mode,
}) {
  const context = await newBrowserContext();
  const page = await context.newPage();
  const polls = observeRecoveryPolls(page);
  const owned = [];
  let userId;
  let intercepted = 0;
  const prefix = `initial-recovery-${mode}-${nanoid(10)}`;
  const routeHandler = async (route) => {
    if (!isPoll(route.request())) return route.continue();
    intercepted++;
    if (mode === "aborted-get") return route.abort("failed");
    await route.fulfill({
      status: 500, contentType: "application/json",
      body: JSON.stringify({ error: "Intentional initial notification failure" }),
    });
  };
  const watermark = () => page.evaluate((id) =>
    sessionStorage.getItem(`cnd-notification-popup-last:${id}`), userId);
  const seed = async (suffix) => {
    const title = `${prefix}-${suffix}`;
    const row = await seedCustomerNotification(query, {
      clerkUserId: userId, title, body: title,
    });
    owned.push({ ...row, title });
    return { ...row, title };
  };
  try {
    // This must precede sign-in navigation, not just a subsequent reload.
    await page.route(pollUrl, routeHandler);
    const identity = await signInFreshClerkUser({
      page, signInClerkUser, nanoid,
      firstName: "Initial", lastName: "Recovery",
    });
    userId = identity.id;
    const history = [await seed("history-one"), await seed("history-two")];
    const freshTitle = `${prefix}-fresh`;
    // Include the aggregate title: replaying two rows could otherwise evade
    // assertions that watch only their individual titles.
    const titles = [...history.map((row) => row.title), freshTitle, "2 new notifications"];
    await watchTitles(page, titles);
    const silent = Object.fromEntries(titles.map((title) => [title, 0]));
    await until(() => intercepted >= 2 && polls.failures.length >= 2,
      "At least two initial notification GETs must fail before any baseline");
    if (mode === "aborted-get") {
      assert.ok(polls.failures.every((failure) => failure.error && !("status" in failure)),
        "Initial aborted GETs must fail at transport level, not return HTTP errors");
    } else {
      assert.ok(polls.failures.every((failure) => failure.status === 500),
        "Initial HTTP failures must return the injected 500 status");
    }
    assert.equal(polls.successes.length, 0, "No successful baseline before recovery");
    assert.equal(await watermark(), null, "Failed fetches must not initialize a watermark");
    assert.deepEqual(await hits(page), silent);

    await page.unroute(pollUrl, routeHandler);
    await until(() => polls.successes.length > 0,
      "Restoring fetching must produce a real first successful response");
    const baseline = polls.successes[0];
    for (const row of history) assert.ok(contains(baseline, row.id));
    const latest = Math.max(0, ...baseline.notifications.map((row) => row.id));
    await until(async () => await watermark() === String(latest),
      "The first successful response must establish the historical watermark");
    const baselinePolls = polls.successes.length;
    await until(() => polls.successes.length > baselinePolls,
      "History must remain silent on a subsequent completed poll");
    assert.deepEqual(await hits(page), silent, "Historical rows must never replay");

    const fresh = await seed("fresh");
    const beforeFresh = polls.successes.length;
    await until(() => polls.successes.slice(beforeFresh).some((data) => contains(data, fresh.id)),
      "A later real response must contain the new event");
    await until(async () => (await hits(page))[freshTitle] === 1,
      "A post-baseline event must appear once");
    const receivedPolls = polls.successes.length;
    await until(() => polls.successes.length >= receivedPolls + 2,
      "Two later completed polls must not duplicate the new event");
    assert.deepEqual(await hits(page), { ...silent, [freshTitle]: 1 });
    return {
      mode: `initial-${mode}`, intercepted,
      successfulPolls: polls.successes.length, hits: await hits(page),
    };
  } finally {
    // Stop the listener before DB cleanup, even when an assertion fails.
    try {
      await polls.stop();
      await context.close();
    } finally {
      const ids = owned.map((row) => row.id);
      const selected = (await query(
        `SELECT id,recipient_clerk_user_id,broadcast FROM notifications WHERE id=ANY($1::int[])`,
        [ids],
      )).rows;
      assert.equal(selected.length, ids.length);
      for (const row of selected) {
        assert.equal(row.broadcast, false);
        assert.equal(row.recipient_clerk_user_id, userId);
      }
      await query(
        `DELETE FROM notifications WHERE id=ANY($1::int[]) AND broadcast=false
         AND recipient_clerk_user_id=$2`, [ids, userId ?? null],
      );
      if (userId) await query(
        `DELETE FROM notification_state WHERE clerk_user_id=$1`, [userId],
      );
      assert.equal((await query(
        `SELECT id FROM notifications WHERE id=ANY($1::int[])`, [ids],
      )).rows.length, 0);
      if (userId) assert.equal((await query(
        `SELECT clerk_user_id FROM notification_state WHERE clerk_user_id=$1`, [userId],
      )).rows.length, 0);
    }
  }
}

/**
 * Pass two freshly signed-in pages in DIFFERENT contexts, their Clerk IDs,
 * notebook query/nanoid helpers. No real orders, broadcasts or auth mocks.
 * All successful notification responses come from the live API.
 */
export async function runNotificationRecoveryChecks({
  pageA, pageB, userA, userB, query, nanoid,
}) {
  assert.notEqual(userA, userB);
  assert.notEqual(pageA.context(), pageB.context());
  const prefix = `recovery-${nanoid(10)}`;
  const owned = [];
  const reports = [];
  const a = observeRecoveryPolls(pageA);
  const b = observeRecoveryPolls(pageB);
  let routeHandler;
  const seed = async (user, suffix) => {
    const title = `${prefix}-${suffix}`;
    const row = await seedCustomerNotification(query, {
      clerkUserId: user, title, body: title,
    });
    owned.push({ ...row, title });
    return { ...row, title };
  };
  try {
    // Wait for successful baselines before creating any fresh events.
    await Promise.all([pageA.reload(), pageB.reload()]);
    await until(() => a.successes.length && b.successes.length,
      "Both accounts must establish real successful notification baselines");
    const old = await seed(userA, "already-seen");
    await until(() => a.successes.some((data) => contains(data, old.id)),
      "A must receive the historical control event");
    await until(() => pageA.evaluate((title) =>
      [...document.querySelectorAll('[role="region"] li')]
        .some((item) => item.textContent.includes(title)), old.title),
    "Control event must first appear as a fresh toast");
    // Let the control toast expire before starting outage observations.
    await pageA.waitForTimeout(10_000);

    for (const mode of ["offline", "http-500", "aborted-get"]) {
      const freshTitle = `${prefix}-${mode}-A`;
      const otherTitle = `${prefix}-${mode}-B`;
      await Promise.all([
        watchTitles(pageA, [old.title, freshTitle, otherTitle]),
        watchTitles(pageB, [old.title, freshTitle, otherTitle]),
      ]);
      const successBefore = a.successes.length;
      const failureBefore = a.failures.length;
      let intercepted = 0;
      if (mode === "offline") {
        await pageA.context().setOffline(true);
        assert.equal(await pageA.evaluate(() => navigator.onLine), false);
      } else {
        routeHandler = async (route) => {
          if (!isPoll(route.request())) return route.continue();
          intercepted++;
          if (mode === "http-500") {
            await route.fulfill({
              status: 500, contentType: "application/json",
              body: JSON.stringify({ error: "Intentional recovery test failure" }),
            });
          } else await route.abort("failed");
        };
        await pageA.route(pollUrl, routeHandler);
      }
      const fresh = await seed(userA, `${mode}-A`);
      const other = await seed(userB, `${mode}-B`);
      if (mode === "offline") {
        // Verify genuine transport failure, not just an online event simulation.
        assert.equal(await pageA.evaluate(async () => {
          try { await fetch("/api/notifications"); return false; }
          catch { return true; }
        }), true);
      } else {
        await until(() => intercepted > 0 && a.failures.length > failureBefore,
          `${mode}: an actual listener GET must fail`);
      }
      await until(async () => (await hits(pageB))[otherTitle] === 1,
        `${mode}: B must remain live while A cannot fetch`);
      assert.equal(a.successes.length, successBefore, "No successful A poll during outage");
      assert.deepEqual(await hits(pageA), {
        [old.title]: 0, [freshTitle]: 0, [otherTitle]: 0,
      });
      if (mode === "offline") {
        await pageA.context().setOffline(false);
        assert.equal(await pageA.evaluate(() => navigator.onLine), true);
      } else {
        await pageA.unroute(pollUrl, routeHandler);
        routeHandler = undefined;
      }
      await until(() => a.successes.slice(successBefore).some((data) => contains(data, fresh.id)),
        `${mode}: restored real API must contain the fresh A event`);
      await until(async () => (await hits(pageA))[freshTitle] === 1,
        `${mode}: recovery must show the fresh A event exactly once`);
      const recoveredA = a.successes.length;
      const recoveredB = b.successes.length;
      await until(() => a.successes.length > recoveredA && b.successes.length > recoveredB,
        `${mode}: both accounts must complete a subsequent successful poll`);
      assert.deepEqual(await hits(pageA), {
        [old.title]: 0, [freshTitle]: 1, [otherTitle]: 0,
      });
      assert.deepEqual(await hits(pageB), {
        [old.title]: 0, [freshTitle]: 0, [otherTitle]: 1,
      });
      assert.ok(a.successes.every((data) => !contains(data, other.id)));
      assert.ok(b.successes.every((data) => !contains(data, fresh.id) && !contains(data, old.id)));
      reports.push({ mode, intercepted, aHits: await hits(pageA), bHits: await hits(pageB) });
    }
    // Session deduplication also survives a reload after recovery.
    await pageA.addInitScript((titles) => {
      window.__recoveryReloadHits = [];
      new MutationObserver(() => {
        for (const item of document.querySelectorAll('[role="region"] li')) {
          if (titles.some((title) => item.textContent.includes(title)))
            window.__recoveryReloadHits.push(item.textContent);
        }
      }).observe(document, { subtree: true, childList: true, characterData: true });
    }, owned.map((row) => row.title));
    const beforeReload = a.successes.length;
    await pageA.reload();
    await until(() => a.successes.length >= beforeReload + 2,
      "Reload must complete initial fetch and a later poll");
    assert.deepEqual(await pageA.evaluate(() => window.__recoveryReloadHits), []);
    return reports;
  } finally {
    await pageA.context().setOffline(false);
    if (routeHandler) await pageA.unroute(pollUrl, routeHandler);
    await Promise.all([a.stop(), b.stop()]);
    const ids = owned.map((row) => row.id);
    // Review exactly the recorded rows before deletion, including recipients.
    const selected = (await query(
      `SELECT id,recipient_clerk_user_id,broadcast FROM notifications WHERE id=ANY($1::int[])`,
      [ids],
    )).rows;
    assert.equal(selected.length, ids.length);
    for (const row of selected) {
      assert.equal(row.broadcast, false);
      assert.ok([userA, userB].includes(row.recipient_clerk_user_id));
    }
    await query(
      `DELETE FROM notifications WHERE id=ANY($1::int[]) AND broadcast=false
       AND recipient_clerk_user_id=ANY($2::text[])`, [ids, [userA, userB]],
    );
    await query(`DELETE FROM notification_state WHERE clerk_user_id=ANY($1::text[])`,
      [[userA, userB]]);
    assert.equal((await query(
      `SELECT id FROM notifications WHERE id=ANY($1::int[])`, [ids],
    )).rows.length, 0);
    assert.equal((await query(
      `SELECT clerk_user_id FROM notification_state WHERE clerk_user_id=ANY($1::text[])`,
      [[userA, userB]],
    )).rows.length, 0);
  }
}
