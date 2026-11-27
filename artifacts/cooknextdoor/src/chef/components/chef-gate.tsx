import { ReactNode } from "react";
import { Link, Redirect } from "wouter";
import { ChefHat, Clock, XCircle } from "lucide-react";
import { useChefSession } from "@/chef/hooks/use-chef-session";
import { PortalLayout } from "@/chef/components/layout";
import { PageSkeleton } from "@/chef/components/states";

export function StatusScreen({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <PortalLayout active="" showNav={false}>
      <div className="max-w-lg mx-auto flex flex-col items-center text-center gap-4 pt-16">
        <div className="w-16 h-16 rounded-full bg-secondary text-cnd-olive grid place-items-center">{icon}</div>
        <h1 className="font-serif text-3xl font-semibold text-cnd-olive" data-testid="text-gate-title">{title}</h1>
        <p className="text-[15px] text-muted-foreground leading-relaxed">{body}</p>
        {action}
      </div>
    </PortalLayout>
  );
}

const btn = "bg-primary text-primary-foreground font-semibold px-6 py-3 rounded-xl hover:bg-cnd-red-deep transition-colors";

export function ChefGate({ active, children }: { active: string; children: (chefId: number) => ReactNode }) {
  const session = useChefSession();

  if (session.state === "loading") {
    return (
      <PortalLayout active={active}>
        <PageSkeleton />
      </PortalLayout>
    );
  }
  if (session.state === "signed-out") return <Redirect to={`~/sign-in?redirect_url=${encodeURIComponent(window.location.href)}`} />;
  if (session.state === "none") {
    return (
      <StatusScreen
        icon={<ChefHat className="w-8 h-8" />}
        title="Open your kitchen"
        body="You don't have a kitchen yet. Tell us about your cooking and apply to become a neighbourhood chef."
        action={<Link href="/apply" className={btn} data-testid="link-apply">Become a Neighbourhood Chef</Link>}
      />
    );
  }
  if (session.state === "pending") {
    return (
      <StatusScreen
        icon={<Clock className="w-8 h-8" />}
        title="Activate your kitchen"
        body="Applications are automatically accepted for now. Refresh to unlock your dashboard."
        action={<button type="button" onClick={session.refetch} className={btn}>Refresh kitchen access</button>}
      />
    );
  }
  if (session.state === "error") {
    return (
      <StatusScreen
        icon={<XCircle className="w-8 h-8" />}
        title="Something went wrong"
        body="We couldn't load your kitchen right now. Please try again."
        action={<button type="button" onClick={() => session.refetch()} className={btn} data-testid="button-retry-session">Retry</button>}
      />
    );
  }
  if (session.state === "rejected") {
    return (
      <StatusScreen
        icon={<XCircle className="w-8 h-8" />}
        title="Application declined"
        body="Unfortunately your chef application wasn't approved this time. Contact support if you think this is a mistake."
      />
    );
  }
  return <PortalLayout active={active}>{children(session.chefId!)}</PortalLayout>;
}
