import { test } from "node:test";
import assert from "node:assert/strict";
import { newPopupNotifications, safePopupLink } from "../artifacts/cooknextdoor/src/lib/notification-popups.ts";
const rows = [3, 5, 4].map(id => ({ id, title: "Update", body: "", link: "/orders" }));
test("first load does not replay history", () => {
  assert.deepEqual(newPopupNotifications(rows, null), { latest: 5, fresh: [] });
});
test("new events are newest first and repeated fetches do not repeat popups", () => {
  assert.deepEqual(newPopupNotifications(rows, 3).fresh.map(r => r.id), [5, 4]);
  assert.equal(newPopupNotifications(rows, 5).fresh.length, 0);
  assert.equal(newPopupNotifications([], 5).latest, 5);
});
test("only internal notification destinations are accepted", () => {
  for (const link of ["https://example.com", "//example.com", "/\\example.com", "javascript:alert(1)", null])
    assert.equal(safePopupLink(link), false);
  assert.equal(safePopupLink("/chef-portal/orders"), true);
  assert.equal(safePopupLink("/test-orders/23"), true);
});
