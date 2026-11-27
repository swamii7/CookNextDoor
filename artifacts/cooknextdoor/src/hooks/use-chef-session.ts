import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export type ChefSessionState =
  | "loading"
  | "signed-out"
  | "none"
  | "pending"
  | "rejected"
  | "approved"
  | "error";

export interface ChefSession {
  state: ChefSessionState;
  chefId: number | null;
  chefName: string | null;
  refetch: () => void;
}

interface ChefMeResponse {
  chefId?: number;
  name?: string;
  status: "none" | "pending" | "rejected" | "approved";
}

export function useChefSession(): ChefSession {
  const { isLoaded, isSignedIn, getToken } = useAuth();

  const { data, isLoading, isError, refetch } = useQuery<ChefMeResponse>({
    queryKey: ["chef-me"],
    enabled: isLoaded && !!isSignedIn,
    staleTime: 30_000,
    queryFn: async () => {
      const token = await getToken();
      const res = await fetch(`${API_BASE}/api/chef/me`, {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) {
        const err: any = new Error("Failed to load chef session");
        err.status = res.status;
        throw err;
      }
      return res.json();
    },
  });

  if (!isLoaded) {
    return { state: "loading", chefId: null, chefName: null, refetch };
  }

  if (!isSignedIn) {
    return { state: "signed-out", chefId: null, chefName: null, refetch };
  }

  if (isError) {
    return { state: "error", chefId: null, chefName: null, refetch };
  }

  if (isLoading || !data) {
    return { state: "loading", chefId: null, chefName: null, refetch };
  }

  return {
    state: data.status,
    chefId: data.chefId ?? null,
    chefName: data.name ?? null,
    refetch,
  };
}
