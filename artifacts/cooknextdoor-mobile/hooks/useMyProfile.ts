import { getGetMarketProfileQueryKey, useGetMarketProfile } from '@workspace/api-client-react';
import { useAuth } from '@/lib/auth';

/** Query key for the signed-in customer's saved profile (name + mobile). */
export const myProfileKey = (userId: string | null) => [...getGetMarketProfileQueryKey(), userId] as const;

/**
 * The signed-in customer's saved profile. `complete` is true once they have saved a name.
 * The account name is the one they typed during onboarding, never a guess.
 */
export function useMyProfile() {
  const { isSignedIn, userId } = useAuth();
  const q = useGetMarketProfile({ query: { queryKey: myProfileKey(userId), enabled: isSignedIn && !!userId, staleTime: 5 * 60_000, retry: 1 } });
  const name = q.data?.name?.trim() || '';
  return {
    query: q,
    name,
    firstName: name.split(/\s+/)[0] ?? '',
    complete: name.length > 0,
  };
}
