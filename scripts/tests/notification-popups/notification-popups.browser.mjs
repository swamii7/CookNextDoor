import assert from "node:assert/strict";

const notificationsPath = "/api/notifications";

/**
 * Use only with the authenticated browser-testing notebook helpers.
 * Each identity should be generated per run; never store auth state.
 */
export async function signInFreshClerkUser({
  page,
  signInClerkUser,
  nanoid,
  firstName,
  lastName,
  basePath = "/",
}) {
  const email = `notification-${nanoid(10).toLowerCase()}@example.com`;
  const signInUrl = await signInClerkUser({
    firstName,
    lastName,
    email,
    basePath,
  });
  await page.goto(signInUrl);
  await page.waitForFunction(
    () => Boolean(window.Clerk?.user?.id),
    null,
    { timeout: 10_000 },
  );
  const identity = await page.evaluate(() => ({
    id: window.Clerk?.user?.id ?? null,
    email: window.Clerk?.user?.primaryEmailAddress?.emailAddress ?? null,
  }));
  assert.ok(identity.id, "Clerk identity should be loaded");
  assert.equal(identity.email, email);
  return identity;
}

/** Count real notification GETs without intercepting or replacing responses. */
export function observeNotificationPolls(page) {
  const requests = [];
  page.on("request", (request) => {
    const parsed = new URL(request.url());
    if (parsed.pathname === notificationsPath && request.method() === "GET") {
      requests.push({ pathname: parsed.pathname, at: Date.now() });
    }
  });
  return {
    requests,
    waitForNext(timeout = 28_000) {
      return page.waitForRequest(
        (request) =>
          new URL(request.url()).pathname === notificationsPath &&
          request.method() === "GET",
        { timeout },
      );
    },
  };
}

/**
 * Watch unique toast list-item insertions. Install before creating an event;
 * counts persist after the toast's short display duration.
 */
export async function watchToastInsertions(page, title) {
  await page.evaluate((watchedTitle) => {
    const region =
      document.querySelector('[role="region"][aria-label="Notifications (F8)"]') ??
      document.querySelector('[role="region"]');
    const seen = new WeakSet();
    window.__notificationPopupTestWatch = { title: watchedTitle, hits: 0 };
    const scan = () => {
      for (const item of region?.querySelectorAll("li") ?? []) {
        if (item.textContent.includes(watchedTitle) && !seen.has(item)) {
          seen.add(item);
          window.__notificationPopupTestWatch.hits += 1;
        }
      }
    };
    new MutationObserver(scan).observe(region ?? document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    scan();
  }, title);
}

export async function toastInsertionCount(page) {
  return page.evaluate(
    () => window.__notificationPopupTestWatch?.hits ?? 0,
  );
}

/** Inserts a customer-only row; broadcast is explicitly false. */
export async function seedCustomerNotification(query, {
  clerkUserId,
  title,
  body,
  link = "/orders",
}) {
  const [row] = (
    await query(
      `INSERT INTO notifications
        (type,title,body,link,recipient_clerk_user_id,broadcast)
       VALUES ('community_post',$1,$2,$3,$4,false)
       RETURNING id,recipient_clerk_user_id,recipient_chef_id,broadcast`,
      [title, body, link, clerkUserId],
    )
  ).rows;
  assert.equal(row.recipient_clerk_user_id, clerkUserId);
  assert.equal(row.recipient_chef_id, null);
  assert.equal(row.broadcast, false);
  return row;
}

/** Inserts a chef-only row; no customer recipient or broadcast is set. */
export async function seedChefNotification(query, {
  chefId,
  title,
  body,
  link = "/chef/orders",
}) {
  const [row] = (
    await query(
      `INSERT INTO notifications
        (type,title,body,link,recipient_chef_id,broadcast)
       VALUES ('new_order',$1,$2,$3,$4,false)
       RETURNING id,recipient_clerk_user_id,recipient_chef_id,broadcast`,
      [title, body, link, chefId],
    )
  ).rows;
  assert.equal(row.recipient_clerk_user_id, null);
  assert.equal(row.recipient_chef_id, chefId);
  assert.equal(row.broadcast, false);
  return row;
}

/**
 * Optional fallback when browser automation cannot create a truly hidden tab.
 * This is a visibility-signal simulation, not genuine browser tab hiding.
 */
export async function simulateVisibilitySignal(page, state) {
  assert.ok(state === "hidden" || state === "visible");
  return page.evaluate((nextState) => {
    if (nextState === "hidden") {
      window.__originalNotificationVisibility = document.visibilityState;
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "hidden",
      });
    } else {
      delete document.visibilityState;
    }
    document.dispatchEvent(new Event("visibilitychange"));
    return {
      state: document.visibilityState,
      hidden: document.hidden,
      simulated: true,
    };
  }, state);
}

/**
 * Cleanup requires explicit IDs recorded by the run. SELECT and review those
 * rows before calling; this will not touch broadcasts or unrelated records.
 */
export async function cleanupOwnedNotificationRows(query, {
  notificationIds,
  customerClerkUserId,
  chefId,
  testClerkUserIds,
  chefRowId,
  chefClerkUserId,
}) {
  const deletedNotifications = (
    await query(
      `DELETE FROM notifications
       WHERE id=ANY($1::int[]) AND broadcast=false
         AND (recipient_clerk_user_id=$2 OR recipient_chef_id=$3)
       RETURNING id`,
      [notificationIds, customerClerkUserId, chefId],
    )
  ).rows;
  const deletedStates = (
    await query(
      `DELETE FROM notification_state
       WHERE clerk_user_id=ANY($1::text[])
       RETURNING clerk_user_id`,
      [testClerkUserIds],
    )
  ).rows;
  const deletedChef = chefRowId
    ? (
        await query(
          `DELETE FROM chefs
           WHERE id=$1 AND clerk_user_id=$2
           RETURNING id`,
          [chefRowId, chefClerkUserId],
        )
      ).rows
    : [];

  assert.equal(deletedNotifications.length, notificationIds.length);
  return {
    deletedNotificationIds: deletedNotifications.map(({ id }) => id),
    deletedStateCount: deletedStates.length,
    deletedChefIds: deletedChef.map(({ id }) => id),
  };
}
