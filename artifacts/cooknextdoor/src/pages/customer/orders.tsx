import { ChefAvatar } from "@/components/ui-kit";
import { priceOf } from "@/lib/money";
import { useQueries } from "@tanstack/react-query";
import { getGetOrderQueryOptions } from "@workspace/api-client-react";
import { CustomerLayout, TopBar } from "@/components/layout";
import { getImageUrl } from "@/lib/image-helper";
import { Link } from "wouter";
import { getStoredOrders } from "@/lib/order-store";
import { TestOrdersSection } from "@/components/market/test-orders-section";

export default function OrdersPage() {
  const stored = getStoredOrders();

  const results = useQueries({
    queries: stored.map(({ id, token }) =>
      getGetOrderQueryOptions(id, {
        request: { headers: { Authorization: `Bearer ${token}` } },
      }),
    ),
  });

  const isLoading = results.some((r) => r.isLoading);
  const orders = results
    .filter((r) => r.data)
    .map((r) => r.data!)
    .sort((a, b) => new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime());

  return (
    <CustomerLayout active="orders" width="medium">
      <TopBar title="My Orders" />
      <div className="p-5 pb-20">
        <TestOrdersSection />
        <h2 className="font-serif text-2xl font-bold text-cnd-olive mt-10 mb-1">Historical records</h2>
        <p className="text-sm text-muted-foreground mb-4">Orders from before test ordering, kept for your reference on this device. Amounts are shown as originally recorded.</p>
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map(i => <div key={i} className="h-32 bg-muted animate-pulse rounded-2xl"></div>)}
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-muted-foreground">No historical records on this device.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {orders.map((order) => (
              <Link key={order.id} href={`/order/${order.id}`} className="block">
                <div className="bg-card p-4 rounded-2xl border border-border shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-3 border-b border-border pb-3">
                    <div className="flex items-center gap-3">
                      <ChefAvatar src={order.chefAvatar} name={order.chefName} className="w-10 h-10" />
                      <div>
                        <div className="font-bold text-sm">{order.chefName}</div>
                        <div className="text-xs text-muted-foreground">{new Date(order.placedAt).toLocaleDateString()}</div>
                      </div>
                    </div>
                    <div className={`px-2 py-1 text-xs font-bold uppercase tracking-wider rounded-md ${
                      order.status === 'completed' ? 'bg-muted text-muted-foreground' : 
                      order.status === 'declined' ? 'bg-destructive/10 text-destructive' :
                      'bg-primary/10 text-primary'
                    }`}>
                      {order.status}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 mb-2 overflow-hidden">
                    {order.items.slice(0, 3).map((item, idx) => (
                      <img key={idx} src={getImageUrl(item.image)} className="w-12 h-12 rounded-lg object-cover" alt={item.name} />
                    ))}
                    {order.items.length > 3 && (
                      <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">
                        +{order.items.length - 3}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex justify-between items-center text-sm pt-2">
                    <span className="text-muted-foreground">{order.items.length} item{order.items.length !== 1 ? 's' : ''}</span>
                    <span className="font-bold">{priceOf(order, order.total)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </CustomerLayout>
  );
}
