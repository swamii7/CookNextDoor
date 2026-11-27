import assert from "node:assert/strict";
import {
  seedCustomerNotification,
  signInFreshClerkUser,
} from "./notification-popups.browser.mjs";
import { observeRecoveryPolls } from "./recovery.browser.mjs";

async function until(predicate, message, timeout = 90_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail(message);
}

// Track open transitions, not just DOM insertions: a closed toast can remain in
// the toast store and reopening that same element must also count as a replay.
function watchVisibleToast(title) {
  window.__muteVisibleObserver?.disconnect();
  const states = new WeakMap();
  window.__muteVisible = { opens: 0, firstOpenedAt: null };
  const scan = () => {
    for (const item of document.querySelectorAll(
      '[role="region"][aria-label="Notifications (F8)"] li',
    )) {
      if (!item.textContent.includes(title)) continue;
      const open = item.getAttribute("data-state") === "open";
      if (open && states.get(item) !== true) {
        window.__muteVisible.opens++;
        window.__muteVisible.firstOpenedAt ??= performance.now();
      }
      states.set(item, open);
    }
  };
  window.__muteVisibleObserver = new MutationObserver(scan);
  window.__muteVisibleObserver.observe(document, {
    subtree: true, childList: true, characterData: true,
    attributes: true, attributeFilter: ["data-state"],
  });
  scan();
}

/** Run in a background authenticated browser notebook job; never use an
 * existing account. Real GETs and natural polling only, no timer/auth mocks. */
export async function runMuteVisibleNotificationCheck({
  newBrowserContext, signInClerkUser, query, nanoid,
}) {
  const context = await newBrowserContext();
  const owned = [];
  let userId;
  let polls;
  let report;
  try {
    const page = await context.newPage();
    polls = observeRecoveryPolls(page);
    const title = `mute-visible-${nanoid(10)}`;
    const identity = await signInFreshClerkUser({
      page, signInClerkUser, nanoid, firstName: "Visible", lastName: "Mute",
    });
    userId = identity.id;
    const preference = () => page.evaluate((id) =>
      localStorage.getItem(`cnd-notification-popups:${id}`), userId);
    await until(async () => polls.successes.length > 0 &&
      await page.evaluate((id) =>
        sessionStorage.getItem(`cnd-notification-popup-last:${id}`) !== null, userId),
    "Fresh account must have a real successful baseline before seeding");
    const bell = page.getByRole("button", { name: "Notifications", exact: true }).first();
    const toggle = page.getByTestId("toggle-notification-popups");
    await bell.click();
    assert.equal(await toggle.isChecked(), true);
    await bell.click();
    await page.evaluate(watchVisibleToast, title);
    const beforeSeed = polls.successes.length;
    const row = await seedCustomerNotification(query, {
      clerkUserId: userId, title, body: title,
    });
    owned.push(row.id);
    const popup = page.locator(
      '[role="region"][aria-label="Notifications (F8)"] li[data-state="open"]',
    ).filter({ hasText: title });
    await until(async () => await popup.isVisible(),
      "The seeded event must become a visible open popup");
    assert.ok(polls.successes.slice(beforeSeed).some((data) =>
      data.notifications.some((notification) => notification.id === row.id)),
    "Visible popup must originate from a real notification response");
    await bell.click({ timeout: 1500 });
    assert.equal(await popup.isVisible(), true, "Popup must still be visible before muting");
    const beforeMute = await page.evaluate(() => performance.now());
    await toggle.uncheck({ timeout: 1500 });
    await until(async () => !await popup.isVisible(),
      "Muting must close the visible popup within 1.5 seconds", 1500);
    // Closed state alone isn't enough: allow the exit animation, then require
    // that even the closing DOM node is no longer visible.
    const anyPopup = page.locator(
      '[role="region"][aria-label="Notifications (F8)"] li',
    ).filter({ hasText: title });
    await until(async () => !await anyPopup.isVisible(),
      "The dismissed popup must leave the screen", 1000);
    const timing = await page.evaluate((start) => ({
      dismissalMs: performance.now() - start,
      lifetimeMs: performance.now() - window.__muteVisible.firstOpenedAt,
      opens: window.__muteVisible.opens,
    }), beforeMute);
    assert.ok(timing.dismissalMs < 3000, "Dismiss promptly after the UI action");
    assert.ok(timing.lifetimeMs < 6000,
      "Dismiss well before the normal 9000ms timeout, not by natural expiry");
    assert.equal(timing.opens, 1);
    assert.equal(await toggle.isChecked(), false);
    assert.equal(await preference(), "off");
    await bell.click();
    await bell.click();
    assert.equal(await toggle.isChecked(), false, "Reopened bell must remain off");
    await toggle.check();
    const beforeSameDocumentPoll = polls.successes.length;
    await until(() => polls.successes.length > beforeSameDocumentPoll,
      "Re-enabling in the same document must complete a natural poll");
    assert.equal(await page.evaluate(() => window.__muteVisible.opens), 1,
      "Re-enabling must not reopen or recreate the dismissed popup");
    assert.equal(await anyPopup.isVisible(), false);
    await toggle.uncheck();
    assert.equal(await preference(), "off");

    // Reload proves storage persistence; observe before React mounts so even a
    // transient history replay cannot be missed.
    await page.addInitScript(watchVisibleToast, title);
    const beforeReload = polls.successes.length;
    await page.reload();
    await until(() => polls.successes.length > beforeReload,
      "Reload must receive a real notification response");
    await bell.click();
    assert.equal(await toggle.isChecked(), false, "Off preference must survive reload");
    assert.equal(await preference(), "off");
    assert.equal(await page.evaluate(() => window.__muteVisible.opens), 0);
    await toggle.check();
    assert.equal(await toggle.isChecked(), true);
    assert.equal(await preference(), "on");
    const beforeEnabledPolls = polls.successes.length;
    await until(() => polls.successes.length >= beforeEnabledPolls + 2,
      "Re-enabling must remain silent across two completed natural polls");
    assert.ok(polls.successes.slice(beforeEnabledPolls).every((data) =>
      data.notifications.some((notification) => notification.id === row.id)),
    "No-replay checks must still receive the original event");
    assert.equal(await page.evaluate(() => window.__muteVisible.opens), 0,
      "Enabling must never replay the dismissed event");
    assert.equal(await anyPopup.isVisible(), false);
    report = { ...timing, persistedOffAfterReload: true, replayOpens: 0,
      successfulPolls: polls.successes.length };
  } finally {
    try {
      await polls?.stop();
    } finally {
      try {
        await context.close();
      } finally {
        const selected = (await query(
          `SELECT id,recipient_clerk_user_id,broadcast FROM notifications WHERE id=ANY($1::int[])`,
          [owned],
        )).rows;
        assert.equal(selected.length, owned.length);
        for (const row of selected) {
          assert.equal(row.recipient_clerk_user_id, userId);
          assert.equal(row.broadcast, false);
        }
        await query(
          `DELETE FROM notifications WHERE id=ANY($1::int[]) AND broadcast=false
           AND recipient_clerk_user_id=$2`, [owned, userId ?? null],
        );
        if (userId) await query(
          `DELETE FROM notification_state WHERE clerk_user_id=$1`, [userId],
        );
        assert.equal((await query(
          `SELECT id FROM notifications WHERE id=ANY($1::int[])`, [owned],
        )).rows.length, 0);
        if (userId) assert.equal((await query(
          `SELECT clerk_user_id FROM notification_state WHERE clerk_user_id=$1`, [userId],
        )).rows.length, 0);
      }
    }
  }
  return { ...report, cleanupVerified: true };
}
