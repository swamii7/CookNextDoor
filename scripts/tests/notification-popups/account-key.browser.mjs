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

/** Run as a background authenticated browser-notebook job; no existing users. */
export async function runAccountKeyIsolationCheck({
  newBrowserContext, signInClerkUser, query, nanoid,
}) {
  const contexts = [];
  const pages = [];
  const polls = [];
  const identities = [];
  const owned = [];
  const prefix = `account-key-${nanoid(10)}`;
  const report = { phases: [], cleanup: false };
  let userId;
  const preferenceKey = (id) => `cnd-notification-popups:${id}`;
  const watermark = (page) => page.evaluate((id) =>
    sessionStorage.getItem(`cnd-notification-popup-last:${id}`), userId);
  const hits = (page) => page.evaluate(() => window.__accountKey.hits);
  const completedPoll = async (index, rowId) => {
    const offset = polls[index].successes.length;
    await pages[index].bringToFront();
    await until(() => polls[index].successes.slice(offset).some((data) =>
      data.notifications.some((row) => row.id === rowId)),
    `Tab ${index + 1} must receive the fixture in a new successful live poll`);
    await until(async () => Number(await watermark(pages[index])) >= rowId,
      `Tab ${index + 1} must consume the fixture`);
  };
  try {
    // Provision the unrelated real identity separately, before the two-tab
    // scenario. Neither scenario page ever signs in as this identity.
    const setup = await newBrowserContext();
    contexts.push(setup);
    const other = await signInFreshClerkUser({
      page: await setup.newPage(), signInClerkUser, nanoid,
      firstName: "Other", lastName: "Preference",
    });
    identities.push(other.id);
    await setup.close();
    contexts.pop();

    const context = await newBrowserContext();
    contexts.push(context);
    const a = await context.newPage();
    pages.push(a);
    polls.push(observeRecoveryPolls(a));
    userId = (await signInFreshClerkUser({
      page: a, signInClerkUser, nanoid, firstName: "Current", lastName: "Preference",
    })).id;
    identities.push(userId);
    assert.notEqual(userId, other.id);
    await until(async () => polls[0].successes.length && await watermark(a) !== null,
      "Tab A must establish a live baseline");
    const b = await context.newPage();
    pages.push(b);
    polls.push(observeRecoveryPolls(b));
    await b.goto(a.url());
    await b.waitForFunction((id) => window.Clerk?.user?.id === id, userId);
    await until(async () => polls[1].successes.length && await watermark(b) !== null,
      "Tab B must establish a live baseline");
    assert.equal(new URL(a.url()).origin, new URL(b.url()).origin);
    for (const page of pages) {
      await page.bringToFront();
      await page.getByRole("button", { name: "Notifications", exact: true }).first().click();
      assert.equal(await page.getByTestId("toggle-notification-popups").isChecked(), true);
      await page.evaluate(({ prefix, otherKey }) => {
        const state = window.__accountKey = { marker: prefix, events: [], hits: [] };
        window.addEventListener("storage", (event) => {
          if (event.key === otherKey) state.events.push({
            oldValue: event.oldValue, newValue: event.newValue,
            trusted: event.isTrusted, local: event.storageArea === localStorage,
          });
        });
        const seen = new WeakSet();
        const scan = () => {
          for (const item of document.querySelectorAll(
            '[role="region"][aria-label="Notifications (F8)"] li',
          )) {
            const text = item.textContent ?? "";
            if (!seen.has(item) && (text.includes(prefix) || /\d+ new notifications/.test(text))) {
              seen.add(item);
              state.hits.push(text);
            }
          }
        };
        new MutationObserver(scan).observe(document.body,
          { subtree: true, childList: true, characterData: true });
      }, { prefix, otherKey: preferenceKey(other.id) });
    }
    const assertCurrent = async (value) => {
      for (const page of pages) {
        assert.equal(await page.getByTestId("toggle-notification-popups").isChecked(), value === "on");
        const state = await page.evaluate((key) => ({
          saved: localStorage.getItem(key), id: window.Clerk?.user?.id,
          marker: window.__accountKey.marker,
        }), preferenceKey(userId));
        assert.equal(state.saved, value, "Unrelated writes must not change the current saved preference");
        assert.equal(state.id, userId, "Both tabs must remain signed in as the current account");
        assert.equal(state.marker, prefix, "Neither scenario document may reload");
      }
    };
    // Persist explicit values instead of relying on the enabled default.
    for (const current of ["off", "on"]) {
      await a.bringToFront();
      await a.getByTestId("toggle-notification-popups").setChecked(current === "on");
      await until(async () =>
        await b.getByTestId("toggle-notification-popups").isChecked() === (current === "on"),
      "Current-account UI changes must converge before the unrelated write");
      await assertCurrent(current);
      const unrelated = current === "off" ? "on" : "off";
      const before = await b.evaluate(() => window.__accountKey.events.length);
      const oldValue = await a.evaluate(({ key, value }) => {
        const old = localStorage.getItem(key);
        localStorage.setItem(key, value); // Real page write, not dispatchEvent.
        return old;
      }, { key: preferenceKey(other.id), value: unrelated });
      assert.equal(oldValue, current === "off" ? null : "on");
      await until(async () => await b.evaluate(() =>
        window.__accountKey.events.length) === before + 1,
      "The peer must receive the unrelated key's native storage event");
      const event = await b.evaluate(() => window.__accountKey.events.at(-1));
      assert.deepEqual(event, { oldValue, newValue: unrelated, trusted: true, local: true });
      await assertCurrent(current);
      for (const page of pages) assert.equal(await page.evaluate((key) =>
        localStorage.getItem(key), preferenceKey(other.id)), unrelated);
      const title = `${prefix}-${current}`;
      const row = await seedCustomerNotification(query, {
        clerkUserId: userId, title, body: title,
      });
      owned.push(row);
      const offsets = polls.map((poll) => poll.successes.length);
      for (let i = 0; i < pages.length; i++) {
        await completedPoll(i, row.id);
        if (current === "on") await until(async () => (await hits(pages[i])).length === 1,
          "Enabled current-account preference must produce a toast despite the unrelated off key");
        await completedPoll(i, row.id);
        const observed = await hits(pages[i]);
        if (current === "off") assert.deepEqual(observed, [],
          "Muted current-account preference must suppress toasts despite the unrelated on key");
        else {
          assert.equal(observed.length, 1, "Further polls must not duplicate or replay muted history");
          assert.ok(observed[0].includes(title), "Only the enabled phase's fresh fixture may toast");
        }
      }
      await assertCurrent(current);
      report.phases.push({
        current, unrelated, nativeEvent: event,
        successfulPolls: polls.map((poll, i) => poll.successes.length - offsets[i]),
        toastInsertions: await Promise.all(pages.map(async (page) => (await hits(page)).length)),
      });
    }
    return report;
  } finally {
    try {
      await Promise.all(polls.map((poll) => poll.stop()));
    } finally {
      try {
        await Promise.all(contexts.map((context) => context.close()));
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
        await query(`SELECT clerk_user_id FROM notification_state
          WHERE clerk_user_id=ANY($1::text[])`, [identities]);
        await query(`DELETE FROM notifications WHERE id=ANY($1::int[]) AND broadcast=false
          AND recipient_clerk_user_id=$2 AND recipient_chef_id IS NULL`, [ids, userId ?? null]);
        await query(`DELETE FROM notification_state WHERE clerk_user_id=ANY($1::text[])`, [identities]);
        assert.equal((await query(`SELECT id FROM notifications WHERE id=ANY($1::int[])`, [ids])).rows.length, 0);
        assert.equal((await query(`SELECT clerk_user_id FROM notification_state
          WHERE clerk_user_id=ANY($1::text[])`, [identities])).rows.length, 0);
        report.cleanup = true;
      }
    }
  }
}
