import { useState } from "react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Show, useClerk, useUser } from "@/lib/auth";
import { User, LogOut, ChevronRight, CalendarClock, Mail, Heart, LifeBuoy } from "lucide-react";
import { ProfileCard, AddressBook } from "@/components/market/account-sections";
import { CustomerLayout, TopBar } from "@/components/layout";
import { AvailabilityAlertSettings } from "@/components/availability-alert-settings";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/support";

function CustomerCareCard() {
  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden mb-5">
      <a
        href={SUPPORT_MAILTO}
        className="flex items-center gap-3 px-4 py-3.5"
        data-testid="link-customer-care"
      >
        <Mail className="w-5 h-5 text-primary" strokeWidth={2.2} />
        <span className="flex-1 min-w-0">
          <span className="block text-[15px] font-medium">Customer care</span>
          <span className="block text-[13px] text-muted-foreground truncate">
            {SUPPORT_EMAIL}
          </span>
        </span>
        <ChevronRight className="w-4 h-4 text-muted-foreground" />
      </a>
    </div>
  );
}

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function SignedOutView() {
  return (
    <div className="px-5 pt-6 flex flex-col items-center text-center">
      <div className="w-20 h-20 rounded-full bg-secondary grid place-items-center mb-5">
        <User className="w-9 h-9 text-primary" strokeWidth={2.2} />
      </div>
      <h1 className="font-serif text-[24px] font-semibold leading-tight mb-2">
        Pull up a chair
      </h1>
      <p className="text-[14px] text-muted-foreground mb-7 max-w-[280px]">
        Sign in to keep track of your orders and get to know the cooks in your
        neighbourhood.
      </p>
      <Link
        href="/sign-in"
        className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold text-[15px] text-center"
        data-testid="link-sign-in"
      >
        Sign In
      </Link>
      <Link
        href="/sign-up"
        className="w-full py-3.5 rounded-xl border border-border bg-card font-semibold text-[15px] text-center mt-3"
        data-testid="link-sign-up"
      >
        Create Account
      </Link>
      <p className="text-[13px] text-muted-foreground mt-7">
        Need a hand? Reach customer care at{" "}
        <a href={SUPPORT_MAILTO} className="text-primary font-semibold" data-testid="link-customer-care-signed-out">
          {SUPPORT_EMAIL}
        </a>
      </p>
    </div>
  );
}

function SignedInView() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const { toast } = useToast();
  const [signingOut, setSigningOut] = useState(false);
  const onSignOut = async (redirectUrl: string) => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut({ redirectUrl });
    } catch {
      toast({ variant: "destructive", title: "Sign out failed", description: "You're still signed in. Check your connection and try again." });
    } finally {
      setSigningOut(false);
    }
  };

  const name =
    user?.fullName ||
    user?.primaryEmailAddress?.emailAddress?.split("@")[0] ||
    "Neighbour";

  return (
    <div className="px-5 pt-4">
      <AvailabilityAlertSettings />
      <div className="flex items-center gap-4 bg-card border border-border rounded-2xl p-4 mb-5">
        {user?.imageUrl ? (
          <img
            src={user.imageUrl}
            alt=""
            className="w-14 h-14 rounded-full object-cover"
          />
        ) : (
          <div className="w-14 h-14 rounded-full bg-secondary grid place-items-center">
            <User className="w-6 h-6 text-primary" strokeWidth={2.2} />
          </div>
        )}
        <div className="min-w-0">
          <div
            className="font-serif text-[18px] font-semibold truncate"
            data-testid="text-account-name"
          >
            {name}
          </div>
          <div className="text-[13px] text-muted-foreground truncate">
            {user?.secondaryLabel}
          </div>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden mb-5">
        <Link
          href="/orders"
          className="flex items-center gap-3 px-4 py-3.5"
          data-testid="link-account-orders"
        >
          <CalendarClock className="w-5 h-5 text-primary" strokeWidth={2.2} />
          <span className="flex-1 text-[15px] font-medium">My Orders</span>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </Link>
        <Link href="/favorites" className="flex items-center gap-3 px-4 py-3.5 border-t border-border" data-testid="link-account-favorites">
          <Heart className="w-5 h-5 text-primary" strokeWidth={2.2} />
          <span className="flex-1 text-[15px] font-medium">Favourites</span>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </Link>
        <Link href="/support" className="flex items-center gap-3 px-4 py-3.5 border-t border-border" data-testid="link-account-support">
          <LifeBuoy className="w-5 h-5 text-primary" strokeWidth={2.2} />
          <span className="flex-1 text-[15px] font-medium">Help and support cases</span>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </Link>
        <Link href="/delete-account" className="flex items-center gap-3 px-4 py-3.5 border-t border-border" data-testid="link-account-deletion">
          <span className="flex-1 text-[15px] font-medium">Request account and data deletion</span>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </Link>
      </div>

      <div className="space-y-5 mb-5">
        <ProfileCard />
        <AddressBook />
      </div>

      <CustomerCareCard />

      <button
        type="button"
        onClick={() => void onSignOut(basePath || "/")}
        disabled={signingOut}
        className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl border border-border bg-card font-semibold text-[15px] text-destructive"
        data-testid="button-sign-out"
      >
        <LogOut className="w-4 h-4" strokeWidth={2.4} />
        Sign Out
      </button>
    </div>
  );
}

export default function AccountPage() {
  return (
    <CustomerLayout active="account" width="narrow">
      <TopBar title="Account" />
      <Show when="signed-in">
        <SignedInView />
      </Show>
      <Show when="signed-out">
        <SignedOutView />
      </Show>
    </CustomerLayout>
  );
}
