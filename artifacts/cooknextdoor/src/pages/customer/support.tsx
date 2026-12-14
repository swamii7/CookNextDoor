import { Link, useSearch } from "wouter";
import { CustomerLayout, TopBar } from "@/components/layout";
import { SupportPanel } from "@/components/market/support-panel";
import { useMyTestOrders } from "@/hooks/use-test-orders";
import { useMarketUser } from "@/lib/market";

export default function SupportPage() {
  const search = useSearch();
  const qs = new URLSearchParams(search);
  const preset = Number(qs.get("order")) || null;
  const topic = qs.get("topic")?.trim().slice(0, 80) || "";
  const presetSubject = preset ? `Order #${preset}${topic ? ` - ${topic}` : ""}` : "";
  const { isLoaded, ready } = useMarketUser();
  const orders = useMyTestOrders("customer", 0);
  return (
    <CustomerLayout active="account" width="wide">
      <TopBar title="Help and support" backTo="/account" />
      <div className="p-5 pb-24">
        {isLoaded && !ready
          ? <p className="text-center py-16"><Link href="/sign-in" className="text-primary font-bold underline">Sign in</Link> to open or follow a support case.</p>
          : <SupportPanel key={`${preset ?? ""}|${topic}`} orders={orders.data ?? []} presetOrderId={preset} presetSubject={presetSubject} />}
      </div>
    </CustomerLayout>
  );
}
