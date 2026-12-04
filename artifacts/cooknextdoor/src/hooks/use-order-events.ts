import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { runOrderEventSync, type OrderSyncState } from "@workspace/api-client-react";
import { useMarketUser } from "@/lib/market";

export function useOrderEvents(role: "chef" | "customer") {
  const { ready, userId } = useMarketUser();
  const qc = useQueryClient();
  const [state, setState] = useState<OrderSyncState>("connecting");
  useEffect(() => {
    if (!ready || !userId) return;
    let active: AbortController | undefined;
    const start = () => {
      active?.abort();
      if (document.visibilityState === "hidden") { setState("paused"); return; }
      const abort = new AbortController(); active = abort;
      void runOrderEventSync({
        role, signal: abort.signal, onState: setState,
        onBatch: () => {
          if (!abort.signal.aborted) void qc.invalidateQueries({
            predicate: (q) => /^\/api\/market\/(test-orders|test-analytics|kitchens)/.test(String(q.queryKey[0])),
          });
        },
      });
    };
    start();
    document.addEventListener("visibilitychange", start);
    return () => { active?.abort(); document.removeEventListener("visibilitychange", start); };
  }, [ready, userId, role, qc]);
  return state;
}
