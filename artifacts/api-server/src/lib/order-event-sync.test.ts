import { afterEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ wait: vi.fn() }));
vi.mock("../../../../lib/api-client-react/src/generated/api", () => ({ waitOrderEvents: mock.wait }));
import { runOrderEventSync, type OrderSyncState } from "../../../../lib/api-client-react/src/order-event-sync";
import type { OrderEventBatch } from "@workspace/api-client-react";

afterEach(() => { vi.useRealTimers(); mock.wait.mockReset(); });
const batch = (cursor: number, reset = false, count = 1) => ({
  cursor, reset, hasMore: false,
  events: reset || !count ? [] : [{ seq: cursor, kind: "order.changed", orderId: 1 }],
});
it("advances cursors after processing and ignores duplicated events", async () => {
  const abort = new AbortController(), seen: number[] = [];
  mock.wait.mockResolvedValueOnce(batch(0, true)).mockResolvedValueOnce(batch(1)).mockResolvedValueOnce(batch(1)).mockResolvedValueOnce(batch(2));
  await runOrderEventSync({
    role: "chef", signal: abort.signal, onState: () => {},
    onBatch: (value) => { seen.push(value.cursor); if (value.cursor === 2) abort.abort(); },
  });
  expect(seen).toEqual([0, 1, 2]);
  expect(mock.wait.mock.calls.map(([params]) => params.cursor)).toEqual([undefined, 0, 1, 1]);
});
it.each([401, 403])("stops instead of retrying an unauthorised subscription (%s)", async (status) => {
  mock.wait.mockRejectedValue({ status });
  const states: OrderSyncState[] = [];
  await runOrderEventSync({ role: "chef", signal: new AbortController().signal, onBatch: () => {}, onState: (state) => states.push(state) });
  expect(states).toEqual(["connecting", "unauthorised"]); expect(mock.wait).toHaveBeenCalledTimes(1);
});
it("retains the cursor through a dropped connection with bounded backoff", async () => {
  vi.useFakeTimers();
  const abort = new AbortController(), states: OrderSyncState[] = [];
  mock.wait.mockResolvedValueOnce(batch(0, true)).mockRejectedValueOnce(Error("offline")).mockResolvedValueOnce(batch(1));
  const run = runOrderEventSync({ role: "customer", signal: abort.signal, onState: (s) => states.push(s), onBatch: (b) => { if (b.cursor) abort.abort(); } });
  await vi.advanceTimersByTimeAsync(2000); await run;
  expect(states).toContain("reconnecting");
  expect(mock.wait.mock.calls.map(([params]) => params.cursor)).toEqual([undefined, 0, 0]);
  expect(vi.getTimerCount()).toBe(0);
});
it("aborts in-flight requests on sign-out without reconnecting", async () => {
  const abort = new AbortController(), states: OrderSyncState[] = [];
  mock.wait.mockImplementation((_params, options) => new Promise((_resolve, reject) => {
    options.signal.addEventListener("abort", () => reject(Error("aborted")), { once: true });
  }));
  const run = runOrderEventSync({ role: "chef", signal: abort.signal, onBatch: () => {}, onState: (s) => states.push(s) });
  abort.abort(); await run;
  expect(states).toEqual(["connecting"]); expect(mock.wait).toHaveBeenCalledTimes(1);
  expect(mock.wait.mock.calls[0][1].signal.aborted).toBe(true);
});
it("reports a missing or malformed protocol instead of displaying live success", async () => {
  mock.wait.mockResolvedValue(null);
  const states: OrderSyncState[] = [];
  await runOrderEventSync({ role: "chef", signal: new AbortController().signal, onBatch: () => {}, onState: (s) => states.push(s) });
  expect(states).toEqual(["connecting", "unavailable"]);
});
it("invalidates snapshots on retention reset even when the reset cursor moves backwards", async () => {
  const abort = new AbortController(), seen: OrderEventBatch[] = [];
  mock.wait.mockResolvedValueOnce(batch(50, true)).mockResolvedValueOnce(batch(2, true));
  await runOrderEventSync({ role: "customer", signal: abort.signal, onState: () => {}, onBatch: (b) => { seen.push(b); if (seen.length === 2) abort.abort(); } });
  expect(seen.map((b) => b.cursor)).toEqual([50, 2]);
});
