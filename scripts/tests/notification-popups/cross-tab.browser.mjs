import assert from "node:assert/strict";
import { seedCustomerNotification, signInFreshClerkUser } from "./notification-popups.browser.mjs";
import { observeRecoveryPolls } from "./recovery.browser.mjs";

async function until(predicate, message) {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.fail(message);
}

/** Real storage events and live polls; run as a background browser-notebook job. */
export async function runCrossTabNotificationCheck({
  newBrowserContext, signInClerkUser, query, nanoid,
}) {
  const context = await newBrowserContext();
  const pages = [];
  const polls = [];
  const owned = [];
  const prefix = `cross-tab-${nanoid(10)}`;
  let userId;
  const report = { successfulPolls: [], storageEvents: [], hits: [], cleanup: false };
  const watermark = (page) => page.evaluate((id) =>
    sessionStorage.getItem(`cnd-notification-popup-last:${id}`), userId);
  const hits = (page) => page.evaluate(() => window.__crossTab.hits);
  const seed = async (suffix) => {
    const title = `${prefix}-${suffix}`;
    const row = await seedCustomerNotification(query, {
      clerkUserId: userId, title, body: title,
    });
    owned.push({ ...row, title });
    return row;
  };
  // Bring each page forward so native background throttling cannot turn a
  // silence assertion into a false pass. Never synthesize visibility or storage.
  const completedPoll = async (index, rowId) => {
    const before = polls[index].successes.length;
    await pages[index].bringToFront();
    await until(() => polls[index].successes.slice(before).some((data) =>
      !rowId || data.notifications.some((row) => row.id === rowId)),
    `Tab ${index + 1} must complete a live successful poll containing the event`);
    if (rowId) await until(async () => Number(await watermark(pages[index])) >= rowId,
      `Tab ${index + 1} must consume the event into its watermark`);
  };
  try {
    const a = await context.newPage();
    pages.push(a);
    polls.push(observeRecoveryPolls(a));
    userId = (await signInFreshClerkUser({
      page: a, signInClerkUser, nanoid, firstName: "Cross", lastName: "Tab",
    })).id;
    await until(async () => polls[0].successes.length && await watermark(a) !== null,
      "Tab A must establish its live baseline");
    const b = await context.newPage();
    pages.push(b);
    polls.push(observeRecoveryPolls(b));
    await b.goto(a.url());
    await b.waitForFunction((id) => window.Clerk?.user?.id === id, userId);
    await until(async () => polls[1].successes.length && await watermark(b) !== null,
      "Tab B must establish its own live baseline");
    for (const page of pages) {
      await page.bringToFront();
      await page.getByRole("button", { name: "Notifications", exact: true }).first().click();
      assert.equal(await page.getByTestId("toggle-notification-popups").isChecked(), true);
      await page.evaluate(({ userId, prefix }) => {
        const state = window.__crossTab = { events: [], hits: [], marker: prefix };
        window.addEventListener("storage", (event) => {
          if (event.key === `cnd-notification-popups:${userId}`)
            state.events.push({ oldValue: event.oldValue, newValue: event.newValue,
              trusted: event.isTrusted, local: event.storageArea === localStorage });
        });
        const seen = new WeakSet();
        const scan = () => {
          for (const item of document.querySelectorAll(
            '[role="region"][aria-label="Notifications (F8)"] li',
          )) {
            const text = item.textContent;
            if (!seen.has(item) && (text.includes(prefix) || /\d+ new notifications/.test(text))) {
              seen.add(item);
              state.hits.push(text);
            }
          }
        };
        new MutationObserver(scan).observe(document.body,
          { subtree: true, childList: true, characterData: true });
      }, { userId, prefix });
    }
    const aToggle = a.getByTestId("toggle-notification-popups");
    const bToggle = b.getByTestId("toggle-notification-popups");
    await a.bringToFront();
    await aToggle.uncheck();
    await b.bringToFront();
    await until(async () => !(await bToggle.isChecked()),
      "A's UI mute must update the already-mounted B checkbox without reload");
    assert.equal(await aToggle.isChecked(), false);
    const assertStorageEvent = async (value) => {
      const state = await b.evaluate(() => window.__crossTab);
      assert.equal(state.marker, prefix, "Tab B must retain the original document");
      assert.ok(state.events.some((event) =>
        event.newValue === value && event.trusted && event.local),
      `Tab B must receive the native localStorage ${value} event`);
      for (const page of pages) assert.equal(await page.evaluate((id) =>
        localStorage.getItem(`cnd-notification-popups:${id}`), userId), value);
    };
    await assertStorageEvent("off");
    const muted = await seed("muted");
    for (let i = 0; i < pages.length; i++) {
      await completedPoll(i, muted.id);
      await completedPoll(i, muted.id);
      assert.deepEqual(await hits(pages[i]), [], "Muted events must never insert a toast");
    }
    await a.bringToFront();
    await aToggle.check();
    await b.bringToFront();
    await until(() => bToggle.isChecked(), "Re-enabling in A must update B without reload");
    await assertStorageEvent("on");
    for (let i = 0; i < pages.length; i++) {
      await completedPoll(i, muted.id);
      assert.deepEqual(await hits(pages[i]), [], "Re-enabling must not replay muted history");
    }
    const fresh = await seed("fresh");
    for (let i = 0; i < pages.length; i++) {
      await completedPoll(i, fresh.id);
      await until(async () => (await hits(pages[i])).length === 1,
        "A later event must produce one toast after re-enabling");
      await completedPoll(i, fresh.id);
      const observed = await hits(pages[i]);
      assert.equal(observed.length, 1, "A further completed poll must not duplicate the toast");
      assert.ok(observed[0].includes(`${prefix}-fresh`));
      assert.ok(!observed[0].includes(`${prefix}-muted`));
      report.hits.push({ muted: 0, fresh: observed.length });
      report.successfulPolls.push(polls[i].successes.length);
    }
    report.storageEvents = await b.evaluate(() => window.__crossTab.events);
    // Competing writers, not three stable propagation checks: issue the next
    // UI action immediately, with no peer-checkbox/storage/poll wait in between.
    // Native event sequences below also reject a check/uncheck that was a no-op.
    const eventOffsets = await Promise.all(pages.map((page) =>
      page.evaluate(() => window.__crossTab.events.length)));
    const hitOffsets = await Promise.all(pages.map(hits));
    const started = Date.now();
    await aToggle.uncheck();
    await bToggle.check();
    await aToggle.uncheck();
    const durationMs = Date.now() - started;
    assert.ok(durationMs < 3_000, `Off/on/off must be a rapid burst (${durationMs}ms)`);
    const expectedEvents = [["on"], ["off", "off"]];
    const assertFinalPreference = async (enabled = false) => {
      for (const [index, page] of pages.entries()) {
        assert.equal(await page.getByTestId("toggle-notification-popups").isChecked(), enabled,
          `Tab ${index + 1}'s final checkbox must be ${enabled ? "on" : "off"}`);
        assert.equal(await page.evaluate((id) =>
          localStorage.getItem(`cnd-notification-popups:${id}`), userId), enabled ? "on" : "off",
        `Tab ${index + 1}'s saved preference must agree with its checkbox`);
        assert.equal(await page.evaluate(() => window.__crossTab.marker), prefix,
          "Rapid changes must not reload either document");
      }
    };
    for (const [index, page] of pages.entries()) {
      await until(async () => (await page.evaluate(() =>
        window.__crossTab.events.length)) >= eventOffsets[index] + expectedEvents[index].length,
      `Tab ${index + 1} must receive every competing native write`);
      const events = await page.evaluate((offset) =>
        window.__crossTab.events.slice(offset), eventOffsets[index]);
      assert.deepEqual(events.map((event) => event.newValue), expectedEvents[index]);
      assert.ok(events.every((event) => event.trusted && event.local),
        "Competing writes must use real localStorage events");
      assert.ok(events.every((event) =>
        event.oldValue === (event.newValue === "on" ? "off" : "on")),
      "Each rapid UI action must actually change the saved preference");
    }
    await until(async () => !(await aToggle.isChecked()) && !(await bToggle.isChecked()),
      "Both mounted checkboxes must converge to the final off write");
    await assertFinalPreference();
    const later = await seed("rapid-final-off");
    const pollOffsets = polls.map((poll) => poll.successes.length);
    for (let i = 0; i < pages.length; i++) {
      await completedPoll(i, later.id);
      await completedPoll(i, later.id);
      assert.deepEqual(await hits(pages[i]), hitOffsets[i],
        "A later recipient-only event must not insert any toast after the final off write");
    }
    await assertFinalPreference();
    report.rapid = {
      durationMs, finalPreference: "off", checkboxes: [false, false],
      storageEvents: await Promise.all(pages.map((page, index) =>
        page.evaluate((offset) => window.__crossTab.events.slice(offset), eventOffsets[index]))),
      successfulPolls: polls.map((poll, index) => poll.successes.length - pollOffsets[index]),
      laterEventToastInsertions: [0, 0],
    };
    // Inverse competing-writer burst starts from the confirmed off state.
    // Both muted fixtures have been consumed by both tabs before enabling.
    const enabledEventOffsets = await Promise.all(pages.map((page) =>
      page.evaluate(() => window.__crossTab.events.length)));
    const enabledHitOffsets = await Promise.all(pages.map(hits));
    const enabledStarted = Date.now();
    await aToggle.check();
    await bToggle.uncheck();
    await aToggle.check();
    const enabledDurationMs = Date.now() - enabledStarted;
    assert.ok(enabledDurationMs < 3_000,
      `On/off/on must be a rapid burst (${enabledDurationMs}ms)`);
    const enabledExpectedEvents = [["off"], ["on", "on"]];
    for (const [index, page] of pages.entries()) {
      await until(async () => (await page.evaluate(() =>
        window.__crossTab.events.length)) >=
          enabledEventOffsets[index] + enabledExpectedEvents[index].length,
      `Tab ${index + 1} must receive every inverse competing native write`);
      const events = await page.evaluate((offset) =>
        window.__crossTab.events.slice(offset), enabledEventOffsets[index]);
      assert.deepEqual(events.map((event) => event.newValue), enabledExpectedEvents[index]);
      assert.ok(events.every((event) => event.trusted && event.local),
        "Inverse competing writes must use real localStorage events");
      assert.ok(events.every((event) =>
        event.oldValue === (event.newValue === "on" ? "off" : "on")),
      "Each inverse rapid UI action must actually change the saved preference");
    }
    await until(async () => await aToggle.isChecked() && await bToggle.isChecked(),
      "Both mounted checkboxes must converge to the final on write");
    await assertFinalPreference(true);
    const enabledPollOffsets = polls.map((poll) => poll.successes.length);
    for (let i = 0; i < pages.length; i++) {
      await completedPoll(i, later.id);
      assert.deepEqual(await hits(pages[i]), enabledHitOffsets[i],
        "Rapid re-enabling must not replay any muted history");
    }
    // Only seed after both tabs have successfully polled the muted history
    // with alerts enabled, so a fresh toast cannot hide a history replay.
    const enabledFresh = await seed("rapid-final-on");
    for (let i = 0; i < pages.length; i++) {
      await completedPoll(i, enabledFresh.id);
      await until(async () => (await hits(pages[i])).length === enabledHitOffsets[i].length + 1,
        `Tab ${i + 1} must toast exactly once for the later recipient-only event`);
      await completedPoll(i, enabledFresh.id);
      const observed = await hits(pages[i]);
      assert.deepEqual(observed.slice(0, enabledHitOffsets[i].length), enabledHitOffsets[i]);
      const inserted = observed.slice(enabledHitOffsets[i].length);
      assert.equal(inserted.length, 1, "Further successful polls must not duplicate or replay toasts");
      assert.ok(inserted[0].includes(`${prefix}-rapid-final-on`));
      assert.ok(!inserted[0].includes(`${prefix}-muted`));
      assert.ok(!inserted[0].includes(`${prefix}-rapid-final-off`));
    }
    await assertFinalPreference(true);
    report.rapidEnabled = {
      durationMs: enabledDurationMs, finalPreference: "on", checkboxes: [true, true],
      storageEvents: await Promise.all(pages.map((page, index) =>
        page.evaluate((offset) => window.__crossTab.events.slice(offset), enabledEventOffsets[index]))),
      successfulPolls: polls.map((poll, index) => poll.successes.length - enabledPollOffsets[index]),
      mutedHistoryToastInsertions: [0, 0], laterEventToastInsertions: [1, 1],
    };
    return report;
  } finally {
    try {
      await Promise.all(polls.map((poll) => poll.stop()));
    } finally {
      try {
        await context.close();
      } finally {
        const ids = owned.map((row) => row.id);
        const selected = (await query(
          `SELECT id,recipient_clerk_user_id,recipient_chef_id,broadcast
           FROM notifications WHERE id=ANY($1::int[])`, [ids],
        )).rows;
        assert.equal(selected.length, ids.length);
        for (const row of selected) {
          assert.equal(row.recipient_clerk_user_id, userId);
          assert.equal(row.recipient_chef_id, null);
          assert.equal(row.broadcast, false);
        }
        // Review state ownership before deleting only this disposable identity.
        if (userId) await query(
          `SELECT clerk_user_id FROM notification_state WHERE clerk_user_id=$1`, [userId],
        );
        await query(
          `DELETE FROM notifications WHERE id=ANY($1::int[]) AND broadcast=false
           AND recipient_clerk_user_id=$2 AND recipient_chef_id IS NULL`, [ids, userId ?? null],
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
        report.cleanup = true;
      }
    }
  }
}
