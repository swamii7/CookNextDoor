import { useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { FlaskConical, KeyRound, Loader2, AlertCircle, RefreshCw } from "lucide-react";
import { useAuth, useLocalTestLogin } from "@/lib/auth";
import { FssaiRegisterNotice } from "@/components/fssai-register-notice";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-background px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute -top-40 -right-32 h-[420px] w-[420px] rounded-full bg-cnd-pistachio/70" />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-40 h-[460px] w-[460px] rounded-full bg-cnd-gold/25" />
      <div className="relative w-full max-w-[420px]">{children}</div>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="mx-auto mb-6 flex w-fit flex-col items-center gap-2" data-testid="link-home-logo">
      <img src={`${basePath}/brand-logo.png`} alt="Cook Next Door" className="h-20 w-auto object-contain" />
    </Link>
  );
}

export function TestBadge() {
  return (
    <div className="mb-5 flex items-start gap-3 rounded-xl border border-dashed border-cnd-gold bg-cnd-gold/15 px-3.5 py-3" data-testid="status-test-login">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-cnd-ink" strokeWidth={2.4} />
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-cnd-ink">Temporary test login</p>
        <p className="mt-0.5 text-[13px] leading-snug text-cnd-ink-soft">For trying the kitchen and the table before real sign-in goes live. Use the login ID and password you were given.</p>
      </div>
    </div>
  );
}

export function TestSignInPage() {
  const ctl = useLocalTestLogin();
  const { isSignedIn } = useAuth();
  const [, setLocation] = useLocation();
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!ctl) return null;
  const pending = ctl.isPending;
  const disabledServer = ctl.session.enabled === false;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (pending) return;
    if (!loginId.trim() || !password) { setError("Enter both your login ID and password."); return; }
    setError(null);
    try {
      const res = await ctl.login(loginId, password);
      if (!res.user) { setError("That login ID and password didn't match a test account."); return; }
      setPassword("");
      setLocation(res.user.role === "chef" ? "/chef-portal" : "/");
    } catch (err) {
      const st = (err as { status?: number })?.status;
      setError(
        st === 401 || st === 400 ? "That login ID and password didn't match a test account."
        : st === 403 || st === 404 ? "Test login is switched off on this server."
        : st === 429 ? "Too many attempts. Wait a minute and try again."
        : "We couldn't reach the kitchen. Check your connection and try again.",
      );
    }
  };

  return (
    <Shell>
      <Brand />
      <div className="rounded-2xl border border-cnd-line bg-cnd-surface p-6 shadow-[0_18px_50px_rgba(42,36,32,0.12)] sm:p-7">
        <TestBadge />
        <h1 className="font-serif text-[26px] font-semibold leading-tight">Welcome back to the table</h1>
        <p className="mt-1.5 mb-6 text-[14px] text-muted-foreground">Chefs land in their kitchen. Neighbours land on today's menus.</p>

        {isSignedIn && (
          <p className="mb-4 rounded-xl bg-secondary px-3.5 py-2.5 text-[13px] text-secondary-foreground" data-testid="text-already-signed-in">
            You're already signed in. Signing in again switches accounts.
          </p>
        )}

        {ctl.session.isError ? (
          <div role="alert" className="mb-4 flex items-center gap-3 rounded-xl border border-border bg-card px-3.5 py-3 text-[13px]">
            <AlertCircle className="h-4 w-4 text-destructive" />
            <span className="flex-1">Couldn't check your session.</span>
            <button type="button" onClick={ctl.session.refetch} className="inline-flex items-center gap-1 font-semibold text-primary" data-testid="button-retry-session">
              <RefreshCw className="h-3.5 w-3.5" /> Retry
            </button>
          </div>
        ) : null}

        {disabledServer ? (
          <p role="alert" className="rounded-xl border border-border bg-card p-4 text-[14px]" data-testid="text-test-login-off">
            Test login is switched off on this server.
          </p>
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="loginId" className="mb-1.5 block text-[13px] font-semibold">Login ID</label>
              <input
                id="loginId" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false}
                value={loginId} onChange={(e) => { setLoginId(e.target.value); setError(null); }}
                placeholder="e.g. customer1" maxLength={80} disabled={pending}
                className="h-12 w-full rounded-xl border border-cnd-line bg-background px-4 text-[15px] outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                data-testid="input-login-id"
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-[13px] font-semibold">Password</label>
              <input
                id="password" name="password" type="password" autoComplete="current-password"
                value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }}
                maxLength={200} disabled={pending}
                className="h-12 w-full rounded-xl border border-cnd-line bg-background px-4 text-[15px] outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                data-testid="input-password"
              />
            </div>
            {error && (
              <p role="alert" className="flex items-start gap-2 text-[13px] font-medium text-destructive" data-testid="text-login-error">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
              </p>
            )}
            <button
              type="submit" disabled={pending || ctl.session.isLoading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground transition hover:bg-cnd-red-deep disabled:opacity-60"
              data-testid="button-sign-in"
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {pending ? "Signing in" : "Sign in"}
            </button>
          </form>
        )}
      </div>
      <p className="mt-5 text-center text-[13px] text-muted-foreground">
        <Link href="/" className="font-semibold text-primary" data-testid="link-browse">Keep browsing without signing in</Link>
      </p>
      <FssaiRegisterNotice className="mt-5" />
    </Shell>
  );
}

export function TestSignUpPage() {
  return (
    <Shell>
      <Brand />
      <div className="rounded-2xl border border-cnd-line bg-cnd-surface p-6 sm:p-7">
        <TestBadge />
        <h1 className="font-serif text-[24px] font-semibold">New accounts are paused</h1>
        <p className="mt-2 text-[14px] text-muted-foreground">During test login, only the prepared chef and customer accounts can sign in. Sign-up opens with real sign-in.</p>
        <Link href="/sign-in" className="mt-5 flex h-12 items-center justify-center rounded-xl bg-primary font-semibold text-primary-foreground" data-testid="link-sign-in">
          Go to test sign-in
        </Link>
      </div>
    </Shell>
  );
}

export function AuthUnavailablePage() {
  return (
    <Shell>
      <Brand />
      <div role="status" className="rounded-2xl border border-cnd-line bg-cnd-surface p-6 text-center sm:p-7" data-testid="status-auth-unavailable">
        <h1 className="font-serif text-[24px] font-semibold">Sign-in is unavailable</h1>
        <p className="mt-2 text-[14px] text-muted-foreground">This build isn't connected to an account service, so nobody can sign in right now. You can still browse dishes and kitchens.</p>
        <Link href="/" className="mt-5 flex h-12 items-center justify-center rounded-xl bg-primary font-semibold text-primary-foreground" data-testid="link-browse">
          Browse today's menus
        </Link>
      </div>
    </Shell>
  );
}
