import assert from "node:assert/strict";
import { toastInsertionCount } from "./notification-popups.browser.mjs";

/**
 * Browser-only fault injection, scoped to this feature and one fresh test user.
 * Leave Clerk and unrelated storage untouched. This simulates SecurityError
 * from Storage methods, not a browser-wide privacy policy.
 */
export function storageFaultScript({ userId, local = false, session = false }) {
  const preferenceKey = `cnd-notification-popups:${userId}`;
  const watermarkKey = `cnd-notification-popup-last:${userId}`;
  const originalGet = Storage.prototype.getItem;
  const originalSet = Storage.prototype.setItem;
  const calls = { localGet: 0, localSet: 0, sessionGet: 0, sessionSet: 0 };
  const shouldBlock = (storage, key, operation) => {
    const kind = local && storage === window.localStorage && key === preferenceKey
      ? "local"
      : session && storage === window.sessionStorage && key === watermarkKey
        ? "session" : null;
    if (!kind) return false;
    calls[`${kind}${operation}`] += 1;
    return true;
  };
  Storage.prototype.getItem = function (key) {
    if (shouldBlock(this, key, "Get")) {
      throw new DOMException("Notification test: storage blocked", "SecurityError");
    }
    return originalGet.call(this, key);
  };
  Storage.prototype.setItem = function (key, value) {
    if (shouldBlock(this, key, "Set")) {
      throw new DOMException("Notification test: storage blocked", "SecurityError");
    }
    return originalSet.call(this, key, value);
  };
  window.__notificationStorageFault = {
    calls,
    // Inspection bypasses only our shim; never log unrelated storage/auth state.
    savedPreference: () => originalGet.call(window.localStorage, preferenceKey),
    savedWatermark: () => originalGet.call(window.sessionStorage, watermarkKey),
    restore: () => {
      Storage.prototype.getItem = originalGet;
      Storage.prototype.setItem = originalSet;
      delete window.__notificationStorageFault;
    },
  };
}

/** Use persistent=true in a fresh page before its first authenticated load. */
export async function blockNotificationStorage(page, options, { persistent = false } = {}) {
  assert.ok(options.userId);
  assert.ok(options.local || options.session);
  if (persistent) await page.addInitScript(storageFaultScript, options);
  await page.evaluate(storageFaultScript, options);
}

export async function storageFaultEvidence(page) {
  return page.evaluate(() => {
    const fault = window.__notificationStorageFault;
    if (!fault) throw new Error("Storage fault is not installed");
    return {
      calls: { ...fault.calls },
      preference: fault.savedPreference(),
      watermark: fault.savedWatermark(),
    };
  });
}

/** Bell must already be open. Checks the real controlled checkbox after click. */
export async function assertFailedPreferenceSave(page) {
  const before = await storageFaultEvidence(page);
  const toggle = page.getByTestId("toggle-notification-popups");
  assert.equal(await toggle.isChecked(), true, "blocked reads default to enabled");
  await toggle.click();
  await page.getByText("Couldn't save your preference", { exact: true })
    .waitFor({ state: "visible" });
  await page.getByText("Your browser is blocking local storage.", { exact: true })
    .waitFor({ state: "visible" });
  assert.equal(await toggle.isChecked(), true, "failed save must not confirm off");
  const after = await storageFaultEvidence(page);
  assert.ok(after.calls.localGet > 0);
  assert.ok(after.calls.localSet > before.calls.localSet);
  assert.equal(after.preference, before.preference, "failed save changed stored value");
  return after;
}

/** Wait for completed real polling responses, not just requests in flight. */
export async function assertNoToastReplay(page, { polls = 2, expected = 1 } = {}) {
  for (let index = 0; index < polls; index += 1) {
    const response = await page.waitForResponse(
      (response) => new URL(response.url()).pathname === "/api/notifications"
        && response.request().method() === "GET",
      { timeout: 35_000 },
    );
    assert.equal(response.status(), 200);
    await response.finished();
    // Allow the fetch promise and React effects to consume this response.
    await page.waitForTimeout(500);
    assert.equal(await toastInsertionCount(page), expected, "poll replayed an alert");
  }
  return storageFaultEvidence(page);
}
