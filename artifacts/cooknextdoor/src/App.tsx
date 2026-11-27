import { lazy, Suspense, useEffect, useRef } from "react";
import {
  Switch,
  Route,
  Router as WouterRouter,
  Redirect,
  useLocation,
} from "wouter";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { ClerkProvider, SignIn, SignUp, useClerk, useAuth } from "@clerk/react";
import { AUTH_MODE, CLERK_PUBLISHABLE_KEY, ClerkAuthFacade, LocalAuthFacade, UnavailableAuthFacade, useAuth as useFacadeAuth } from "@/lib/auth";
import { FssaiRegisterNotice } from "@/components/fssai-register-notice";
import { TestSignInPage, TestSignUpPage, AuthUnavailablePage } from "@/pages/auth/test-sign-in";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import { shadcn } from "@clerk/themes";
import { Toaster } from "@/components/ui/toaster";
import { NotificationPopups } from "@/components/notification-popups";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CartProvider, useCart } from "@/hooks/use-cart";
import NotFound from "@/pages/not-found";

// Customer
import DiscoverPage from "@/pages/customer/discover";
import DishDetailPage from "@/pages/customer/dish-detail";
import ChefProfilePage from "@/pages/customer/chef-profile";
import CartPage from "@/pages/customer/cart";
import CheckoutPage from "@/pages/customer/checkout";
import OrderDetailPage from "@/pages/customer/order-detail";
import OrdersPage from "@/pages/customer/orders";
import AccountPage from "@/pages/customer/account";
import CommunityPage from "@/pages/customer/community";
import FavoritesPage from "@/pages/customer/favorites";
import SupportPage from "@/pages/customer/support";
import DeleteAccountPage from "@/pages/customer/delete-account";
import TestOrderDetailPage from "@/pages/customer/test-order-detail";

// Chef Portal (nested under /chef-portal; links inside are portal-relative)
import { ErrorBoundary } from "@/chef/components/error-boundary";
// Keep chef-only dependencies out of the initial customer download.
const ChefDashboardPage = lazy(() => import("@/chef/pages/dashboard"));
const ChefOrdersPage = lazy(() => import("@/chef/pages/orders"));
const ChefMenuPage = lazy(() => import("@/chef/pages/menu"));
const ChefEarningsPage = lazy(() => import("@/chef/pages/earnings"));
const ChefCashoutPage = lazy(() => import("@/chef/pages/cashout"));
const ChefMapPage = lazy(() => import("@/chef/pages/map"));
const ChefSettingsPage = lazy(() => import("@/chef/pages/settings"));
const ChefApplyPage = lazy(() => import("@/chef/pages/apply"));
const ChefAdminPage = lazy(() => import("@/chef/pages/admin"));
const ChefFeedbackPage = lazy(() => import("@/chef/pages/feedback"));
const ChefNotFoundPage = lazy(() => import("@/chef/pages/not-found"));


const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

// This project uses the owner's external Clerk instance directly.
// When neither Clerk nor test login is available the app still renders
// (signed-out) and the sign-in routes show an honest notice instead of crashing.
const clerkPubKey = CLERK_PUBLISHABLE_KEY;
const clerkProxyUrl = undefined;

// Clerk passes full paths to routerPush/routerReplace, but wouter's
// setLocation prepends the base — strip it to avoid doubling.
function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/brand-logo.png`,
  },
  variables: {
    colorPrimary: "#B4532A",
    colorForeground: "#2B211C",
    colorMutedForeground: "#6E6157",
    colorDanger: "#B4532A",
    colorBackground: "#FFFFFF",
    colorInput: "#FAF6EC",
    colorInputForeground: "#2B211C",
    colorNeutral: "#2B211C",
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    borderRadius: "0.75rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox:
      "bg-white rounded-2xl w-[400px] max-w-full overflow-hidden shadow-[0_18px_50px_rgba(42,36,32,0.12)] border border-[#E6DEC9]",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle:
      "font-serif text-[22px] font-semibold text-[#2B211C]",
    headerSubtitle: "text-[13px] text-[#6E6157]",
    socialButtonsBlockButtonText: "text-[#2B211C] font-medium",
    formFieldLabel: "text-[#2B211C] font-medium",
    footerActionLink: "text-[#B4532A] font-semibold hover:text-[#94421F]",
    footerActionText: "text-[#6E6157]",
    dividerText: "text-[#6E6157]",
    identityPreviewEditButton: "text-[#B4532A]",
    formFieldSuccessText: "text-[#2B211C]",
    alertText: "text-[#2B211C]",
    logoBox: "justify-center",
    logoImage: "h-24 w-auto object-contain",
    socialButtonsBlockButton:
      "bg-white border border-[#E6DEC9] hover:bg-[#FAF6EC]",
    formButtonPrimary:
      "bg-[#B4532A] hover:bg-[#94421F] text-white font-semibold",
    formFieldInput: "bg-[#FAF6EC] border-[#E6DEC9] text-[#2B211C]",
    footerAction: "justify-center",
    dividerLine: "bg-[#E6DEC9]",
    alert: "bg-[#FAF6EC] border-[#E6DEC9]",
    otpCodeFieldInput: "bg-[#FAF6EC] border-[#E6DEC9] text-[#2B211C]",
    formFieldRow: "gap-2",
    main: "gap-5",
  },
};

// Wires the generated API client to send the Clerk session token as a
// Bearer header on every request (needed for chef-gated endpoints).
function ClerkApiAuthBridge() {
  const { getToken, isSignedIn } = useAuth();

  useEffect(() => {
    setAuthTokenGetter(isSignedIn ? () => getToken() : null);
    return () => setAuthTokenGetter(null);
  }, [getToken, isSignedIn]);

  return null;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: any) => {
        if (error?.status === 401 || error?.status === 403) return false;
        return failureCount < 3;
      },
    },
  },
});

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      {/* path must be the full browser path — Clerk reads window.location.pathname directly */}
      <div className="flex w-full max-w-[420px] flex-col items-center gap-5">
        <SignIn
          routing="path"
          path={`${basePath}/sign-in`}
          signUpUrl={`${basePath}/sign-up`}
        />
        <FssaiRegisterNotice className="w-full" />
      </div>
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
      />
    </div>
  );
}

// Keeps the webview up-to-date when the signed-in user changes by
// invalidating the QueryClient cache.
function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (
        prevUserIdRef.current !== undefined &&
        prevUserIdRef.current !== userId
      ) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function ChefPortalLoadError() {
  return (
    <div role="alert" className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-background p-6 text-center">
      <h1 className="text-xl font-semibold">Unable to load the chef portal</h1>
      <p>Please check your connection and try again.</p>
      {/* React.lazy caches rejected imports; reload retries with the current build. */}
      <button type="button" onClick={() => window.location.reload()} className="rounded-md bg-primary px-4 py-2 text-primary-foreground">
        Reload page
      </button>
      <a href={`${basePath}/`} className="underline">Back to discovery</a>
    </div>
  );
}

function ChefPortalRoutes() {
  const [location] = useLocation();
  return (
    <ErrorBoundary resetKey={location} FallbackComponent={ChefPortalLoadError}>
      <Suspense fallback={
        <div role="status" aria-live="polite" className="flex min-h-[100dvh] items-center justify-center bg-background text-muted-foreground">
          Loading chef portal…
        </div>
      }>
        <Switch>
        <Route path="/" component={ChefDashboardPage} />
        <Route path="/orders" component={ChefOrdersPage} />
        <Route path="/menu" component={ChefMenuPage} />
        <Route path="/earnings" component={ChefEarningsPage} />
        <Route path="/cashout" component={ChefCashoutPage} />
        <Route path="/map" component={ChefMapPage} />
        <Route path="/settings" component={ChefSettingsPage} />
        <Route path="/apply" component={ChefApplyPage} />
        <Route path="/admin" component={ChefAdminPage} />
        <Route path="/feedback" component={ChefFeedbackPage} />
        <Route component={ChefNotFoundPage} />
        </Switch>
      </Suspense>
    </ErrorBoundary>
  );
}

const LEGACY_KITCHEN: Record<string, string> = {
  "": "/chef-portal",
  orders: "/chef-portal/orders",
  menu: "/chef-portal/menu",
  earnings: "/chef-portal/earnings",
  location: "/chef-portal/map",
  admin: "/chef-portal/admin",
};

function LegacyKitchenRedirect({ params }: { params: { rest?: string } }) {
  const key = (params.rest ?? "").replace(/\/+$/, "");
  return <Redirect to={LEGACY_KITCHEN[key] ?? "/chef-portal"} replace />;
}

function Router() {
  return (
    <Switch>
      {/* Customer Routes */}
      <Route path="/" component={DiscoverPage} />
      <Route path="/dish/:id" component={DishDetailPage} />
      <Route path="/chef/orders"><Redirect to="/chef-portal/orders" replace /></Route>
      <Route path="/chef/:id" component={ChefProfilePage} />
      <Route path="/cart" component={CartPage} />
      <Route path="/checkout" component={CheckoutPage} />
      <Route path="/order/:id" component={OrderDetailPage} />
      <Route path="/orders" component={OrdersPage} />
      <Route path="/account" component={AccountPage} />
      <Route path="/community" component={CommunityPage} />
      <Route path="/favorites" component={FavoritesPage} />
      <Route path="/support" component={SupportPage} />
      <Route path="/delete-account" component={DeleteAccountPage} />
      <Route path="/test-orders/:id" component={TestOrderDetailPage} />

      {/* Chef Portal — same app, same tab; shares Clerk + QueryClient */}
      <Route path="/chef-portal" nest>
        <ChefPortalRoutes />
      </Route>
      <Route path="/kitchen"><Redirect to="/chef-portal" replace /></Route>
      <Route path="/kitchen/:rest*" component={LegacyKitchenRedirect} />

      {/* Auth Routes — the /*? optional wildcard is required for Clerk's
          OAuth sub-paths (/sign-in/sso-callback, /sign-in/factor-one) */}
      {AUTH_MODE === "clerk" ? (
        <>
          <Route path="/sign-in/*?" component={SignInPage} />
          <Route path="/sign-up/*?" component={SignUpPage} />
        </>
      ) : AUTH_MODE === "local" ? (
        <>
          <Route path="/sign-in/*?" component={TestSignInPage} />
          <Route path="/email-sign-in" component={TestSignInPage} />
          <Route path="/sign-up/*?" component={TestSignUpPage} />
        </>
      ) : (
        <>
          <Route path="/sign-in/*?" component={AuthUnavailablePage} />
          <Route path="/email-sign-in" component={AuthUnavailablePage} />
          <Route path="/sign-up/*?" component={AuthUnavailablePage} />
        </>
      )}

      <Route component={NotFound} />
    </Switch>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: "Welcome back to the table",
            subtitle: "Sign in to order from home cooks in your Mumbai neighbourhood",
          },
        },
        signUp: {
          start: {
            title: "Pull up a chair",
            subtitle: "Create your account to get cooking",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkApiAuthBridge />
        <ClerkQueryClientCacheInvalidator />
        <ClerkAuthFacade>
          <AppShell />
        </ClerkAuthFacade>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function AppShell({ resetCartOnAccountChange = false }: { resetCartOnAccountChange?: boolean }) {
  return (
    <CartProvider>
      {resetCartOnAccountChange && <CartAccountReset />}
      <TooltipProvider>
        <Router />
        <NotificationPopups />
        <Toaster />
      </TooltipProvider>
    </CartProvider>
  );
}

// Local test login: empty the shared browser cart whenever the account switches or signs out.
function CartAccountReset() {
  const { userId, isLoaded } = useFacadeAuth();
  const { clearCart } = useCart();
  const clearRef = useRef(clearCart);
  clearRef.current = clearCart;
  const prev = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!isLoaded) return;
    if (prev.current !== undefined && prev.current !== userId) clearRef.current();
    prev.current = userId;
  }, [userId, isLoaded]);
  return null;
}

function App() {
  return (
    <WouterRouter base={basePath}>
      {AUTH_MODE === "clerk" ? (
        <ClerkProviderWithRoutes />
      ) : (
        <QueryClientProvider client={queryClient}>
          {AUTH_MODE === "local" ? (
            <LocalAuthFacade>
              <AppShell resetCartOnAccountChange />
            </LocalAuthFacade>
          ) : (
            <UnavailableAuthFacade>
              <AppShell />
            </UnavailableAuthFacade>
          )}
        </QueryClientProvider>
      )}
    </WouterRouter>
  );
}

export default App;
