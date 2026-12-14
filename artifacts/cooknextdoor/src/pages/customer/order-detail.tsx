import { ChefAvatar } from "@/components/ui-kit";
import { priceOf } from "@/lib/money";
import { useEffect, useRef } from "react";
import {
  useGetOrder,
  getGetOrderQueryKey,
  useConfirmOrderPayment,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { CustomerLayout, TopBar } from "@/components/layout";
import { getImageUrl } from "@/lib/image-helper";
import { useParams, Link } from "wouter";
import { Clock, MapPin, Navigation } from "lucide-react";
import { getOrderToken } from "@/lib/order-store";
import { OrderStepTracker } from "@/components/market/order-step-tracker";
import { OrderHelp } from "@/components/market/order-help";
import { OrderDetailSkeleton } from "@/components/skeletons";
import { buildTracker, trackerLabel } from "@/lib/order-tracker";
import { MiniMap } from "@/components/discover-map";
import { directionsUrl } from "@/lib/location";

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const orderId = parseInt(id || "0", 10);
  const token = orderId ? getOrderToken(orderId) : null;
  const queryClient = useQueryClient();

  const { data: order, isLoading } = useGetOrder(orderId, { 
    query: { 
      enabled: !!orderId && !!token,
      queryKey: getGetOrderQueryKey(orderId),
      refetchInterval: 5000,
    },
    request: token
      ? { headers: { Authorization: `Bearer ${token}` } }
      : undefined,
  });

  const confirmPayment = useConfirmOrderPayment({
    request: token
      ? { headers: { Authorization: `Bearer ${token}` } }
      : undefined,
  });
  const lastConfirmAttempt = useRef(0);
  const isPending = order?.paymentStatus === "pending";

  // While payment is pending, periodically re-check with the server (at most
  // every 10s, piggybacking on the 5s order poll). The webhook usually
  // settles the payment first; this is a client-side reconciliation fallback.
  useEffect(() => {
    if (!isPending || !token || confirmPayment.isPending) return;
    const now = Date.now();
    if (now - lastConfirmAttempt.current < 10_000) return;
    lastConfirmAttempt.current = now;
    confirmPayment.mutate(
      { id: orderId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: getGetOrderQueryKey(orderId),
          });
        },
      },
    );
  }, [isPending, token, orderId, confirmPayment, queryClient, order]);

  if (!orderId || !token) {
    return (
      <CustomerLayout active="orders" width="medium">
        <div className="p-5 text-center py-16">
          <p className="text-muted-foreground">Order not found.</p>
          <Link href="/orders" className="text-primary text-sm font-semibold mt-2 block">Back to orders</Link>
        </div>
      </CustomerLayout>
    );
  }

  if (isLoading) return <CustomerLayout active="orders" width="medium"><TopBar title="Order" backTo="/orders" /><div className="p-5"><OrderDetailSkeleton /></div></CustomerLayout>;
  if (!order) return <CustomerLayout active="orders" width="medium"><div className="p-5">Order not found</div></CustomerLayout>;

  const isDeclined = order.status === "declined";
  // Historical orders only record when they were placed, so later steps show no time.
  const tracker = buildTracker({ status: order.status, placedAt: order.placedAt, fulfillment: order.fulfillment });
  const place = order.fulfillment === "pickup" ? (order.pickupAddress || order.pickupArea) : order.deliveryAddress;
  const currentInfo = <>
    {order.fulfillment === "pickup" ? "Pickup" : "Delivery"}{order.scheduledTime ? `: ${order.scheduledTime}` : ""}.
    {place ? <> {order.fulfillment === "pickup" ? "Pickup at" : "Delivering to"} {place}.</> : null}
  </>;

  return (
    <CustomerLayout active="orders" width="medium">
      <TopBar title={`Order #${order.id}`} backTo="/orders" />
      <div className="p-5 pb-10">
        {isPending && !confirmPayment.isPending && !confirmPayment.isSuccess && (
          <div className="bg-accent/10 border border-accent/30 rounded-2xl p-4 mb-6 flex items-start gap-3">
            <Clock className="w-5 h-5 text-accent shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground">
              We haven't received your payment for this order yet. If you just
              paid, this page will update shortly.
            </p>
          </div>
        )}

        <section className="bg-card p-5 rounded-2xl border border-border shadow-sm mb-6" aria-labelledby="order-status-title">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <h2 id="order-status-title" className="font-serif text-xl font-bold">{trackerLabel(order.status, order.fulfillment)}</h2>
            <span className="text-xs text-muted-foreground">{order.fulfillment === "pickup" ? `Pickup${order.pickupArea ? ` in ${order.pickupArea}` : ""}` : "Delivery"}</span>
          </div>
          {isDeclined && <p className="mb-4 rounded-xl bg-destructive/5 p-3 text-sm text-destructive">The chef was unable to accept this order.</p>}
          <OrderStepTracker steps={tracker.steps} terminal={tracker.terminal} currentInfo={currentInfo} />
        </section>

        {!isDeclined && order.fulfillment === "delivery" && order.deliveryAddress && (
          <div className="bg-card rounded-2xl border border-border p-5 mb-6">
            <h3 className="font-bold mb-1 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary" /> Delivering To
            </h3>
            <p className="text-sm text-foreground font-semibold">{order.deliveryAddress}</p>
            {order.deliveryTrackingUrl && (
              <a
                href={order.deliveryTrackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex items-center justify-center gap-2 w-full bg-primary text-primary-foreground font-bold text-sm py-3 rounded-xl"
              >
                <Navigation className="w-4 h-4" /> Track Your Courier
              </a>
            )}
          </div>
        )}

        {!isDeclined && order.fulfillment === "pickup" && (
          order.pickupAddress ? (
            <div className="bg-card rounded-2xl border border-border p-5 mb-6">
              <h3 className="font-bold mb-1 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-primary" /> Pickup Location
              </h3>
              <p className="text-sm text-foreground font-semibold mb-1">{order.pickupAddress}</p>
              {order.pickupInstructions && (
                <p className="text-xs text-muted-foreground mb-4">{order.pickupInstructions}</p>
              )}
              {order.pickupLat != null && order.pickupLng != null && (
                <>
                  <MiniMap lat={order.pickupLat} lng={order.pickupLng} label={order.pickupAddress} />
                  <a
                    href={directionsUrl(order.pickupLat, order.pickupLng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 flex items-center justify-center gap-2 w-full bg-primary text-primary-foreground font-bold text-sm py-3 rounded-xl"
                  >
                    <Navigation className="w-4 h-4" /> Get Directions
                  </a>
                </>
              )}
            </div>
          ) : order.status === "new" ? (
            <div className="bg-accent/10 border border-accent/30 rounded-2xl p-4 mb-6 flex items-start gap-3">
              <MapPin className="w-5 h-5 text-accent shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground">
                The exact pickup address in <span className="font-bold text-foreground">{order.pickupArea}</span> will
                be shared here as soon as the chef confirms your order.
              </p>
            </div>
          ) : null
        )}

        <div className="bg-card rounded-2xl border border-border p-5 mb-6">
          <Link href={`/chef/${order.chefId}`} className="flex items-center gap-3 mb-5 pb-5 border-b border-border">
            <ChefAvatar src={order.chefAvatar} name={order.chefName} className="w-10 h-10" />
            <div>
              <div className="font-bold text-sm">Prepared by {order.chefName}</div>
              <div className="text-xs text-primary font-semibold">View Profile</div>
            </div>
          </Link>

          <h3 className="font-bold mb-3">Order Details</h3>
          <div className="space-y-3 mb-5">
            {order.items.map((item) => (
              <div key={item.id} className="flex gap-3">
                <div className="font-bold w-6">{item.quantity}x</div>
                <div className="flex-1">
                  <div className="text-sm font-semibold">{item.name}</div>
                  {item.spiceLevel && <div className="text-xs text-muted-foreground">Spice: {item.spiceLevel}</div>}
                </div>
                <div className="text-sm font-semibold">{priceOf(order, item.unitPrice * item.quantity)}</div>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-sm border-t border-border pt-4">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{priceOf(order, order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Platform Fee</span>
              <span>{priceOf(order, order.platformFee)}</span>
            </div>
            {order.deliveryFee > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Delivery Fee</span>
                <span>{priceOf(order, order.deliveryFee)}</span>
              </div>
            )}
            {order.tip > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Tip</span>
                <span>{priceOf(order, order.tip)}</span>
              </div>
            )}
            {order.rewardsDiscount > 0 && (
              <div className="flex justify-between text-accent">
                <span>Rewards</span>
                <span>-{priceOf(order, order.rewardsDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold pt-2 text-base">
              <span>Total</span>
              <span className="text-primary">{priceOf(order, order.total)}</span>
            </div>
          </div>
        </div>

        <OrderHelp orderId={order.id} useCases={false} />
      </div>
    </CustomerLayout>
  );
}
