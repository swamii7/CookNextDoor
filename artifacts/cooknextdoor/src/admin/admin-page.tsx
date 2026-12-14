import { useEffect, useState } from "react";
import { AdminLayout, PageHeader } from "@/admin/layout";
import { Input } from "@/components/ui/input";
import { FssaiAdmin } from "@/admin/fssai-admin";
import { AdminMarket } from "@/admin/admin-market";
import { ChefPreregistrationsAdmin } from "@/admin/chef-preregistrations-admin";
import { ShieldCheck, Loader2, Check, X, FileText, LogOut } from "lucide-react";


interface Application {
  chefId: number;
  name: string;
  tagline: string | null;
  bio: string | null;
  yearsCooking: number | null;
  address: string | null;
  pickupArea: string | null;
  foodHandlerCertified: boolean | null;
}

// The API is mounted at /api on the domain root, not under this app's base path.
const API_ROOT = "/api/";

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <AdminLayout>{children}</AdminLayout>
  );
}

export default function KitchenAdminPage() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminId, setAdminId] = useState("");
  const [password, setPassword] = useState("");
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deciding, setDeciding] = useState<number | null>(null);

  const loadApplications = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_ROOT}admin/chef-applications`, {
        credentials: "include",
      });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!res.ok) {
        setError("Failed to load applications");
        return;
      }
      const body = await res.json();
      setApps(body.applications ?? []);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_ROOT}admin/session`, {
          credentials: "include",
        });
        const body = await res.json();
        if (!cancelled && body.authenticated) {
          setAuthenticated(true);
          loadApplications();
        }
      } catch {
        // fall through to login screen
      } finally {
        if (!cancelled) setCheckingSession(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_ROOT}admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ adminId: adminId.trim(), password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Sign-in failed");
        return;
      }
      setPassword("");
      setAuthenticated(true);
      await loadApplications();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await fetch(`${API_ROOT}admin/logout`, {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // ignore network errors on logout
    }
    setAuthenticated(false);
    setApps([]);
  };

  const decide = async (chefId: number, decision: "approve" | "reject") => {
    setDeciding(chefId);
    setError(null);
    try {
      const res = await fetch(
        `${API_ROOT}admin/chef-applications/${chefId}/decision`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ decision }),
        },
      );
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Failed to save decision");
        return;
      }
      setApps((prev) => prev.filter((a) => a.chefId !== chefId));
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setDeciding(null);
    }
  };

  if (checkingSession) {
    return (
      <Screen>
        <PageHeader eyebrow="Operations" title="Admin" />
        <div className="flex justify-center pt-16">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      </Screen>
    );
  }

  if (!authenticated) {
    return (
      <Screen>
        <PageHeader eyebrow="Operations" title="Admin" />
        <div className="max-w-md mx-auto bg-card border border-border rounded-3xl flex flex-col items-center px-8 py-10 gap-4 text-center">
          <div className="w-16 h-16 rounded-full bg-primary/10 text-primary grid place-items-center">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h1 className="font-serif text-2xl font-bold">Admin sign in</h1>
          <p className="text-sm text-muted-foreground">
            Sign in with your admin ID and password to review chef
            applications. This is separate from customer accounts.
          </p>
          <form
            className="w-full space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (adminId.trim() && password) login();
            }}
          >
            <Input
              type="text"
              value={adminId}
              onChange={(e) => setAdminId(e.target.value)}
              placeholder="Admin ID"
              autoComplete="username"
              data-testid="input-admin-id"
            />
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              autoComplete="current-password"
              data-testid="input-admin-password"
            />
            {error && (
              <p className="text-sm text-destructive font-medium" data-testid="text-admin-error">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading || !adminId.trim() || !password}
              className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-40"
              data-testid="button-admin-login"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader eyebrow="Operations" title="Chef applications" sub="Approve or decline neighbours applying to cook." />
      <div className="pb-16">
        <div className="flex justify-end mb-3">
          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground"
            data-testid="button-admin-logout"
          >
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
        {error && (
          <p className="text-sm text-destructive font-medium mb-4" data-testid="text-admin-error">
            {error}
          </p>
        )}
        <ChefPreregistrationsAdmin />
        <FssaiAdmin />
        <AdminMarket />
        {loading ? (
          <div className="flex justify-center pt-10">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : apps.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl p-8 text-center">
            <p className="text-muted-foreground" data-testid="text-no-applications">
              No pending applications.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {apps.map((app) => (
              <div
                key={app.chefId}
                className="bg-card border border-border rounded-2xl p-4"
                data-testid={`card-application-${app.chefId}`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h2 className="font-serif text-lg font-bold">{app.name}</h2>
                    {app.tagline && (
                      <p className="text-sm text-muted-foreground">{app.tagline}</p>
                    )}
                  </div>
                  {app.foodHandlerCertified && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-primary bg-primary/10 rounded-full px-2 py-1">
                      <FileText className="w-3 h-3" /> Cert
                    </span>
                  )}
                </div>
                {app.bio && <p className="text-sm mb-2 leading-relaxed">{app.bio}</p>}
                <div className="text-xs text-muted-foreground space-y-0.5 mb-4">
                  {app.yearsCooking != null && <p>{app.yearsCooking} years cooking</p>}
                  {app.address && <p>{app.address}</p>}
                  {app.pickupArea && <p>Area: {app.pickupArea}</p>}
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={deciding === app.chefId}
                    onClick={() => decide(app.chefId, "reject")}
                    className="flex-1 py-2.5 rounded-xl border border-border bg-card font-semibold text-sm flex items-center justify-center gap-1.5 text-destructive disabled:opacity-40"
                    data-testid={`button-reject-${app.chefId}`}
                  >
                    <X className="w-4 h-4" /> Decline
                  </button>
                  <button
                    type="button"
                    disabled={deciding === app.chefId}
                    onClick={() => decide(app.chefId, "approve")}
                    className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm flex items-center justify-center gap-1.5 disabled:opacity-40"
                    data-testid={`button-approve-${app.chefId}`}
                  >
                    <Check className="w-4 h-4" /> Approve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Screen>
  );
}
