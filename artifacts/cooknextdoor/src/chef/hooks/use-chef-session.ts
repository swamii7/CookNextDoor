import { useAuth } from "@/lib/auth";
import {
  useGetChefSession,
  getGetChefSessionQueryKey,
} from "@workspace/api-client-react";

export type ChefSessionState =
  | "loading"
  | "signed-out"
  | "none"
  | "pending"
  | "rejected"
  | "approved"
  | "error";

export interface ChefSessionInfo {
  state: ChefSessionState;
  chefId: number | null;
  chefName: string | null;
  refetch: () => void;
}

export function useChefSession(): ChefSessionInfo {
  const { isLoaded, isSignedIn } = useAuth();

  const { data, isLoading, isError, refetch } = useGetChefSession({
    query: {
      queryKey: getGetChefSessionQueryKey(),
      enabled: isLoaded && !!isSignedIn,
      staleTime: 30_000,
    },
    request: { credentials: "include" },
  });

  const re = () => {
    void refetch();
  };

  if (!isLoaded) return { state: "loading", chefId: null, chefName: null, refetch: re };
  if (!isSignedIn) return { state: "signed-out", chefId: null, chefName: null, refetch: re };
  if (isError) return { state: "error", chefId: null, chefName: null, refetch: re };
  if (isLoading || !data) return { state: "loading", chefId: null, chefName: null, refetch: re };

  return {
    state: data.status,
    chefId: data.chefId ?? null,
    chefName: data.name ?? null,
    refetch: re,
  };
}
