/**
 * Auth facade. Every screen imports useAuth/useUser/useClerk/Show/SignInButton
 * from here instead of @clerk/react so the app can run on:
 *  - "clerk": the owner's external Clerk instance (production default)
 *  - "local": TEMPORARY server-session test login (dev builds only, see vite.config.ts)
 *  - "unavailable": no Clerk key and test login off; browsing works, sign-in shows a notice
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useAuth as useClerkAuth,
  useUser as useClerkUser,
  useClerk as useClerkClient,
  SignInButton as ClerkSignInButton,
} from "@clerk/react";
import {
  getGetTestAuthSessionQueryKey,
  useGetTestAuthSession,
  useLoginTestAccount,
  useLogoutTestAccount,
  type TestAuthSession,
  type TestAuthUser,
} from "@workspace/api-client-react";

export type AuthMode = "clerk" | "local" | "unavailable";

const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;
export const AUTH_MODE: AuthMode =
  import.meta.env.VITE_TEST_AUTH_ENABLED === "true" ? "local" : clerkKey ? "clerk" : "unavailable";
export const CLERK_PUBLISHABLE_KEY = clerkKey ?? "";

export type FacadeUser = {
  id: string;
  fullName: string | null;
  firstName: string | null;
  imageUrl: string | null;
  primaryEmailAddress: { emailAddress: string } | null;
  /** Shown under the name where an email would go (local test accounts). */
  secondaryLabel: string | null;
  role: TestAuthUser["role"] | null;
  loginId: string | null;
};

type SignOutOptions = { redirectUrl?: string };

export type AuthValue = {
  mode: AuthMode;
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  user: FacadeUser | null;
  /** Browser always uses cookies in local mode, so this resolves null there. */
  getToken: () => Promise<string | null>;
  signOut: (opts?: SignOutOptions) => Promise<void>;
};

const nullToken = async () => null;
const AuthContext = createContext<AuthValue | null>(null);

function useFacade(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error("Auth facade used outside <AuthFacadeProvider>");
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
  const v = useFacade();
  return { signOut: v.signOut };
}
export function useAuthMode() {
  return useFacade().mode;
}

export function Show({ when, children }: { when: "signed-in" | "signed-out"; children: ReactNode }) {
  const { isLoaded, isSignedIn } = useFacade();
  if (!isLoaded) return null;
  return (when === "signed-in") === isSignedIn ? <>{children}</> : null;
}

/** Clerk modal in Clerk mode; a plain navigation to /sign-in otherwise. */
export function SignInButton({ children, mode }: { children: ReactNode; mode?: "modal" | "redirect" }) {
  const [, setLocation] = useLocation();
  if (AUTH_MODE === "clerk") return <ClerkSignInButton mode={mode}>{children}</ClerkSignInButton>;
  return (
    <span onClickCapture={(e) => { e.preventDefault(); setLocation("/sign-in"); }} style={{ display: "contents" }}>
      {children}
    </span>
  );
}

/* ---------------------------------- Clerk --------------------------------- */

export function ClerkAuthFacade({ children }: { children: ReactNode }) {
  const auth = useClerkAuth();
  const { user } = useClerkUser();
  const clerk = useClerkClient();
  const getTokenRef = useRef(auth.getToken);
  getTokenRef.current = auth.getToken;
  const signOutRef = useRef(clerk.signOut);
  signOutRef.current = clerk.signOut;
  const getToken = useCallback(() => getTokenRef.current(), []);
  const signOut = useCallback(async (opts?: SignOutOptions) => { await signOutRef.current(opts); }, []);

  const facadeUser = useMemo<FacadeUser | null>(() => {
    if (!user) return null;
    const email = user.primaryEmailAddress?.emailAddress ?? null;
    return {
      id: user.id,
      fullName: user.fullName ?? null,
      firstName: user.firstName ?? null,
      imageUrl: user.imageUrl ?? null,
      primaryEmailAddress: email ? { emailAddress: email } : null,
      secondaryLabel: email,
      role: null,
      loginId: null,
    };
  }, [user]);

  const value = useMemo<AuthValue>(() => ({
    mode: "clerk",
    isLoaded: !!auth.isLoaded,
    isSignedIn: !!auth.isSignedIn,
    userId: auth.userId ?? null,
    user: facadeUser,
    getToken,
    signOut,
  }), [auth.isLoaded, auth.isSignedIn, auth.userId, facadeUser, getToken, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/* ------------------------------ Unavailable ------------------------------- */

export function UnavailableAuthFacade({ children }: { children: ReactNode }) {
  const value = useMemo<AuthValue>(() => ({
    mode: "unavailable", isLoaded: true, isSignedIn: false, userId: null, user: null,
    getToken: nullToken, signOut: async () => {},
  }), []);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/* ---------------------------- Local test login ---------------------------- */

type LocalCtl = {
  session: { isLoading: boolean; isError: boolean; refetch: () => void; enabled: boolean | null };
  login: (loginId: string, password: string) => Promise<TestAuthSession>;
  isPending: boolean;
};
const LocalCtlContext = createContext<LocalCtl | null>(null);
export function useLocalTestLogin() {
  return useContext(LocalCtlContext);
}

const SESSION_KEY = getGetTestAuthSessionQueryKey();
const isSessionKey = (k: readonly unknown[]) => k[0] === SESSION_KEY[0];

function toFacadeUser(u: TestAuthUser): FacadeUser {
  return {
    id: u.id,
    fullName: u.name,
    firstName: u.name.split(/\s+/)[0] ?? u.name,
    imageUrl: null,
    primaryEmailAddress: null,
    secondaryLabel: `Test account · ${u.loginId}`,
    role: u.role,
    loginId: u.loginId,
  };
}

export function LocalAuthFacade({ children, onAccountChange }: { children: ReactNode; onAccountChange?: () => void }) {
  const qc = useQueryClient();
  const [, setLocation] = useLocation();
  const session = useGetTestAuthSession({
    query: { queryKey: SESSION_KEY, retry: false, staleTime: 60_000, refetchOnWindowFocus: true },
  });
  const loginMut = useLoginTestAccount();
  // The logout route requires a JSON content type even with an empty body.
  const logoutMut = useLogoutTestAccount({ request: { headers: { "Content-Type": "application/json" } } });

  const status = (session.error as { status?: number } | null)?.status;
  const sUser = session.data?.user ?? null;
  const userId = sUser?.id ?? null;
  const user = useMemo(() => (sUser ? toFacadeUser(sUser) : null), [sUser]);

  // Account isolation: drop every cached account query (but keep the session) on switch/logout.
  const accountRef = useRef(onAccountChange);
  accountRef.current = onAccountChange;
  const prev = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (session.isLoading) return;
    if (prev.current !== undefined && prev.current !== userId) {
      void qc.resetQueries({ predicate: (q) => !isSessionKey(q.queryKey) });
      accountRef.current?.();
    }
    prev.current = userId;
  }, [userId, session.isLoading, qc]);

  // Session expiry: any 401 while signed in re-checks the server session.
  const signedInRef = useRef(false);
  signedInRef.current = !!userId;
  useEffect(() => {
    return qc.getQueryCache().subscribe((ev) => {
      if (ev.type !== "updated" || ev.action.type !== "error") return;
      if (isSessionKey(ev.query.queryKey)) return;
      const st = (ev.action.error as { status?: number } | null)?.status;
      if (st === 401 && signedInRef.current) void qc.invalidateQueries({ queryKey: SESSION_KEY });
    });
  }, [qc]);

  const loginFn = useRef(loginMut.mutateAsync);
  loginFn.current = loginMut.mutateAsync;
  const logoutFn = useRef(logoutMut.mutateAsync);
  logoutFn.current = logoutMut.mutateAsync;

  const login = useCallback(async (loginId: string, password: string) => {
    const res = await loginFn.current({ data: { loginId: loginId.trim(), password, client: "web" } });
    qc.setQueryData<TestAuthSession>(SESSION_KEY, { ...res, token: null });
    return res;
  }, [qc]);

  const signOut = useCallback(async () => {
    // Only treat the session as gone when the server confirms it (success, or 401 = already expired).
    // Any other failure leaves the HttpOnly cookie alive, so keep the signed-in state and rethrow.
    try {
      await logoutFn.current();
    } catch (err) {
      if ((err as { status?: number } | null)?.status !== 401) throw err;
    }
    qc.setQueryData<TestAuthSession>(SESSION_KEY, (old) => ({ enabled: old?.enabled ?? true, user: null, token: null }));
    setLocation("/");
  }, [qc, setLocation]);

  const value = useMemo<AuthValue>(() => ({
    mode: "local",
    isLoaded: !session.isLoading,
    isSignedIn: !!userId,
    userId,
    user,
    getToken: nullToken,
    signOut,
  }), [session.isLoading, userId, user, signOut]);

  const refetch = session.refetch;
  const ctl = useMemo<LocalCtl>(() => ({
    session: {
      isLoading: session.isLoading,
      isError: session.isError && status !== 401,
      refetch: () => void refetch(),
      enabled: session.data ? session.data.enabled : null,
    },
    login,
    isPending: loginMut.isPending,
  }), [session.isLoading, session.isError, status, refetch, session.data, login, loginMut.isPending]);

  return (
    <LocalCtlContext.Provider value={ctl}>
      <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    </LocalCtlContext.Provider>
  );
}
