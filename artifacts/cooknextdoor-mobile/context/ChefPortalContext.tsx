import { createContext, useContext } from 'react';

export const ChefCtx = createContext<{ chefId: number; name: string | null } | null>(null);

export function useChefId() {
  const v = useContext(ChefCtx);
  if (!v) throw new Error('useChefId must be used inside the Chef Portal');
  return v;
}
