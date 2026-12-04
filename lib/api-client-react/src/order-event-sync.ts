import { waitOrderEvents } from "./generated/api";
import type { OrderEventBatch } from "./generated/api.schemas";

export type OrderSyncState = "connecting" | "connected" | "reconnecting" | "unauthorised" | "unavailable" | "paused";

export async function runOrderEventSync(options: {
  role: "chef" | "customer"; signal: AbortSignal;
  onBatch: (batch: OrderEventBatch) => void;
  onState: (state: OrderSyncState) => void;
}) {
  let cursor: number | undefined;
  let failures = 0;
  const { signal, onBatch, onState, role } = options;
  onState("connecting");
  while (!signal.aborted) {
    try {
      const request = new AbortController();
      const cancel = () => request.abort();
      signal.addEventListener("abort", cancel, { once: true });
      const timer = setTimeout(cancel, 35000);
      let batch: OrderEventBatch;
      try {
        batch = await waitOrderEvents({ role, cursor, waitMs: 25000 }, { signal: request.signal, credentials: "include" });
      } finally { clearTimeout(timer); signal.removeEventListener("abort", cancel); }
      if (signal.aborted) return;
      if (!batch || typeof batch !== "object" || !Number.isSafeInteger(batch.cursor) || !Array.isArray(batch.events) || typeof batch.reset !== "boolean") {
        onState("unavailable"); return;
      }
      if (!batch.reset && cursor !== undefined && batch.cursor < cursor) {
        onState("unavailable"); return;
      }
      const unseen = batch.events.filter((event) => event.seq > (cursor ?? -1));
      if (batch.reset || unseen.length) onBatch({ ...batch, events: unseen });
      if (signal.aborted) return;
      cursor = batch.cursor;
      failures = 0;
      onState("connected");
    } catch (error) {
      if (signal.aborted) return;
      const status = typeof error === "object" && error !== null && "status" in error ? error.status : null;
      if (status === 401 || status === 403) { onState("unauthorised"); return; }
      if (status === 404) { onState("unavailable"); return; }
      onState("reconnecting");
      const timeout = Math.min(30000, 1000 * 2 ** Math.min(failures++, 5)) + Math.random() * 500;
      await new Promise<void>((resolve) => {
        const finish = () => { clearTimeout(timer); signal.removeEventListener("abort", finish); resolve(); };
        const timer = setTimeout(finish, timeout);
        signal.addEventListener("abort", finish, { once: true });
        if (signal.aborted) finish();
      });
    }
  }
}
