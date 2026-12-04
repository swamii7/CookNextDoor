import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { runOrderEventSync, type OrderSyncState } from "@workspace/api-client-react";
import { useAuth } from "./auth";

export function useConsumerOrderEvents() {
  const { isSignedIn, userId } = useAuth();
  const qc = useQueryClient();
  const [state, setState] = useState<OrderSyncState>("connecting");
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (value) => setActive(value === "active"));
    return () => sub.remove();
  }, []);
  useFocusEffect(useCallback(() => {
    if (!isSignedIn || !userId || !active) { setState("paused"); return; }
    const abort = new AbortController();
    void runOrderEventSync({
      role: "customer", signal: abort.signal, onState: setState,
      onBatch: () => {
        if (!abort.signal.aborted) void qc.invalidateQueries({
          predicate: (q) => /^\/api\/market\/(test-orders|test-analytics|kitchens)/.test(String(q.queryKey[0])),
        });
      },
    });
    return () => abort.abort();
  }, [isSignedIn, userId, active, qc]));
  return state;
}
