/**
 * Auth facade for the Expo app. Screens import useAuth/useUser/useClerk from here.
 *  - "clerk": external Clerk (default)
 *  - "local": TEMPORARY server-session test login (EXPO_PUBLIC_TEST_AUTH_ENABLED === 'true')
 *  - "unavailable": no Clerk key and test login off
 * Native keeps the test bearer token in expo-secure-store; mobile web relies on the
 * server's HttpOnly cookie (requests sent with credentials: 'include').
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { unregisterPush } from './push';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth as useClerkAuth, useUser as useClerkUser, useClerk as useClerkClient } from '@clerk/expo';
import {
  getGetTestAuthSessionQueryKey,
  useGetTestAuthSession,
  useLoginTestAccount,
  useLogoutTestAccount,
  setAuthTokenGetter,
  type TestAuthSession,
  type TestAuthUser,
} from '@workspace/api-client-react';

export const SHOW_GOOGLE_AUTH = false;
export type AuthMode = 'clerk' | 'local' | 'unavailable';
const clerkKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
export const AUTH_MODE: AuthMode =
  __DEV__ && process.env.EXPO_PUBLIC_TEST_AUTH_ENABLED === 'true' ? 'local' : clerkKey ? 'clerk' : 'unavailable';
export const CLERK_PUBLISHABLE_KEY = clerkKey ?? '';

const IS_WEB = Platform.OS === 'web';
const TOKEN_KEY = 'cnd_test_auth_token';
const CART_KEY = 'cnd_cart';

export type FacadeUser = {
  id: string;
  fullName: string | null;
  firstName: string | null;
  imageUrl: string | null;
  primaryEmailAddress: { emailAddress: string } | null;
  secondaryLabel: string | null;
  role: TestAuthUser['role'] | null;
  loginId: string | null;
  /** Verified sign-in mobile (E.164) when the account has one. */
  phone: string | null;
};

type AuthValue = {
  mode: AuthMode;
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  user: FacadeUser | null;
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);
function useFacade() {
  const v = useContext(AuthContext);
  if (!v) throw new Error('Auth facade used outside its provider');
  return v;
}
export function useAuth() {
  const v = useFacade();
  return { isLoaded: v.isLoaded, isSignedIn: v.isSignedIn, userId: v.userId, getToken: v.getToken, signOut: v.signOut, mode: v.mode };
}
export function useUser() {
  const v = useFacade();
  return { isLoaded: v.isLoaded, isSignedIn: v.isSignedIn, user: v.user };
}
export function useClerk() {
  return { signOut: useFacade().signOut };
}

/* --------------------------------- Clerk --------------------------------- */

export function ClerkAuthFacade({ children }: { children: React.ReactNode }) {
  const auth = useClerkAuth();
  const { user } = useClerkUser();
  const clerk = useClerkClient();
  const tokenRef = useRef(auth.getToken);
  tokenRef.current = auth.getToken;
  const outRef = useRef(clerk.signOut);
  outRef.current = clerk.signOut;
  const getToken = useCallback(() => tokenRef.current(), []);
  const signOut = useCallback(async () => { await unregisterPush(); await outRef.current(); }, []);
  const fu = useMemo<FacadeUser | null>(() => {
    if (!user) return null;
    const email = user.primaryEmailAddress?.emailAddress ?? null;
    return {
      id: user.id, fullName: user.fullName ?? null, firstName: user.firstName ?? null, imageUrl: user.imageUrl ?? null,
      primaryEmailAddress: email ? { emailAddress: email } : null, secondaryLabel: email, role: null, loginId: null,
      phone: user.primaryPhoneNumber?.phoneNumber ?? null,
    };
  }, [user]);
  const value = useMemo<AuthValue>(() => ({
    mode: 'clerk', isLoaded: !!auth.isLoaded, isSignedIn: !!auth.isSignedIn, userId: auth.userId ?? null, user: fu, getToken, signOut,
  }), [auth.isLoaded, auth.isSignedIn, auth.userId, fu, getToken, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/* ------------------------------ Unavailable ------------------------------ */

export function UnavailableAuthFacade({ children }: { children: React.ReactNode }) {
  const value = useMemo<AuthValue>(() => ({
    mode: 'unavailable', isLoaded: true, isSignedIn: false, userId: null, user: null,
    getToken: async () => null, signOut: async () => {},
  }), []);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/* ---------------------------- Local test login --------------------------- */

type LocalCtl = {
  login: (loginId: string, password: string) => Promise<TestAuthSession>;
  isPending: boolean;
  sessionError: boolean;
  serverEnabled: boolean | null;
  retry: () => void;
};
const LocalCtlContext = createContext<LocalCtl | null>(null);
export function useLocalTestLogin() {
  return useContext(LocalCtlContext);
}

const SESSION_KEY = getGetTestAuthSessionQueryKey();
const isSessionKey = (k: readonly unknown[]) => k[0] === SESSION_KEY[0];
const webCreds: RequestInit | undefined = IS_WEB ? { credentials: 'include' } : undefined;

function toFacadeUser(u: TestAuthUser): FacadeUser {
  return {
    id: u.id, fullName: u.name, firstName: u.name.split(/\s+/)[0] ?? u.name, imageUrl: null,
    primaryEmailAddress: null, secondaryLabel: `Test account · ${u.loginId}`, role: u.role, loginId: u.loginId, phone: null,
  };
}

async function readToken() {
  if (IS_WEB) return null;
  try { return await SecureStore.getItemAsync(TOKEN_KEY); } catch { return null; }
}
/** Thrown when the device could not save or erase the session token. */
export class AuthPersistenceError extends Error {
  constructor(message: string) { super(message); this.name = 'AuthPersistenceError'; }
}
async function writeToken(t: string | null) {
  if (IS_WEB) return;
  try {
    if (t) await SecureStore.setItemAsync(TOKEN_KEY, t);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (e) {
    throw new AuthPersistenceError(
      t ? 'Signed in, but this device couldn’t save the session securely.' : 'Signed out, but this device couldn’t erase the saved session.',
    );
  }
}

export function LocalAuthFacade({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const tokenRef = useRef<string | null>(null);
  const [tokenReady, setTokenReady] = useState(IS_WEB);

  // Stable getter: native bearer from secure storage, null in the browser (cookie).
  const getToken = useCallback(async () => (IS_WEB ? null : tokenRef.current), []);

  useEffect(() => {
    let alive = true;
    void readToken().then((t) => { if (!alive) return; tokenRef.current = t; setTokenReady(true); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    setAuthTokenGetter(getToken);
    return () => setAuthTokenGetter(null);
  }, [getToken]);

  const session = useGetTestAuthSession({
    query: { queryKey: SESSION_KEY, enabled: tokenReady, retry: false, staleTime: 60_000 },
    request: webCreds,
  });
  const loginMut = useLoginTestAccount({ request: webCreds });
  const logoutMut = useLogoutTestAccount({
    request: { ...(webCreds ?? {}), headers: { 'Content-Type': 'application/json' } },
  });

  const status = (session.error as { status?: number } | null)?.status;
  const sUser = session.data?.user ?? null;
  const userId = sUser?.id ?? null;
  const user = useMemo(() => (sUser ? toFacadeUser(sUser) : null), [sUser]);
  const isLoaded = tokenReady && !session.isLoading;

  // Server says no session (expired/revoked) -> forget the stored native token.
  useEffect(() => {
    if (!isLoaded) return;
    if ((session.data && !session.data.user) || status === 401) {
      if (tokenRef.current) {
        tokenRef.current = null;
        // Server already rejects this token, so a failed erase is harmless; still report it.
        writeToken(null).catch((e: unknown) => console.warn('[auth] could not erase expired session token', e));
      }
    }
  }, [isLoaded, session.data, status]);

  // Account isolation: clear cached account data on switch/sign-out, keep the session query.
  const prev = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!isLoaded) return;
    if (prev.current !== undefined && prev.current !== userId) {
      // Reset active observers rather than destroying a query that just mounted
      // on the post-login destination; reset clears old data and refetches it.
      void qc.resetQueries({ predicate: (q) => !isSessionKey(q.queryKey) });
    }
    prev.current = userId;
  }, [userId, isLoaded, qc]);

  // Any 401 while signed in re-checks the session.
  const signedIn = useRef(false);
  signedIn.current = !!userId;
  useEffect(() => qc.getQueryCache().subscribe((ev) => {
    if (ev.type !== 'updated' || ev.action.type !== 'error' || isSessionKey(ev.query.queryKey)) return;
    if ((ev.action.error as { status?: number } | null)?.status === 401 && signedIn.current) {
      void qc.invalidateQueries({ queryKey: SESSION_KEY });
    }
  }), [qc]);

  const loginFn = useRef(loginMut.mutateAsync);
  loginFn.current = loginMut.mutateAsync;
  const logoutFn = useRef(logoutMut.mutateAsync);
  logoutFn.current = logoutMut.mutateAsync;

  const login = useCallback(async (loginId: string, password: string) => {
    const res = await loginFn.current({ data: { loginId: loginId.trim(), password, client: IS_WEB ? 'web' : 'native' } });
    const token = IS_WEB ? null : res.token ?? null;
    if (!IS_WEB && res.user && !token) throw new AuthPersistenceError('The server did not return a session for this device.');
    try {
      await writeToken(token);
    } catch (e) {
      // Can't persist: revoke the fresh server session so nothing lingers, then surface the failure.
      tokenRef.current = token;
      try { await logoutFn.current(); } catch { /* best effort; token is not stored anywhere */ }
      tokenRef.current = null;
      throw e;
    }
    tokenRef.current = token;
    qc.setQueryData<TestAuthSession>(SESSION_KEY, { ...res, token: null });
    return res;
  }, [qc]);

  const signOut = useCallback(async () => {
    const leaving = prev.current;
    await unregisterPush();
    // Only sign out locally once the server confirms (success, or 401 = already expired).
    try {
      await logoutFn.current();
    } catch (err) {
      if ((err as { status?: number } | null)?.status !== 401) throw err;
    }
    tokenRef.current = null;
    if (leaving) AsyncStorage.removeItem(`${CART_KEY}:${leaving}`).catch((e: unknown) => console.warn('[auth] could not clear cart', e));
    qc.setQueryData<TestAuthSession>(SESSION_KEY, (old) => ({ enabled: old?.enabled ?? true, user: null, token: null }));
    // Server session is revoked; a failed erase only leaves a dead token, but report it.
    await writeToken(null);
  }, [qc]);

  const value = useMemo<AuthValue>(() => ({
    mode: 'local', isLoaded, isSignedIn: !!userId, userId, user, getToken, signOut,
  }), [isLoaded, userId, user, getToken, signOut]);

  const refetch = session.refetch;
  const ctl = useMemo<LocalCtl>(() => ({
    login,
    isPending: loginMut.isPending,
    sessionError: session.isError && status !== 401,
    serverEnabled: session.data ? session.data.enabled : null,
    retry: () => void refetch(),
  }), [login, loginMut.isPending, session.isError, status, session.data, refetch]);

  return (
    <LocalCtlContext.Provider value={ctl}>
      <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    </LocalCtlContext.Provider>
  );
}
