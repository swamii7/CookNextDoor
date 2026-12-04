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
import { CheckCircle2, Clock, ChefHat, MapPin, Navigation } from "lucide-react";
import { getOrderToken } from "@/lib/order-store";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/support";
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

  if (isLoading) return <CustomerLayout active="orders" width="medium"><div className="p-5">Loading...</div></CustomerLayout>;
  if (!order) return <CustomerLayout active="orders" width="medium"><div className="p-5">Order not found</div></CustomerLayout>;

  const steps = ["new", "cooking", "ready", "completed"];
  const currentStepIdx = steps.indexOf(order.status === "accepted" ? "cooking" : order.status);
  const preparing = order.status === "accepted" || order.status === "cooking";
  const isDeclined = order.status === "declined";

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

        {isDeclined ? (
          <div className="bg-destructive/10 text-destructive p-5 rounded-2xl mb-8 border border-destructive/20 text-center">
            <h2 className="font-bold text-lg mb-1">Order Declined</h2>
            <p className="text-sm">We're sorry, the chef was unable to accept your order at this time. You have not been charged.</p>
          </div>
        ) : (
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm mb-8 text-center">
            <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
              {order.status === "completed" ? <CheckCircle2 className="w-8 h-8" /> : 
               order.status === "ready" ? <MapPin className="w-8 h-8" /> :
               preparing ? <ChefHat className="w-8 h-8" /> :
               <Clock className="w-8 h-8" />}
            </div>
            <h2 className="font-serif text-2xl font-bold mb-1">
              {order.status === "completed" ? "Order Complete" : 
               order.status === "ready" ? (order.fulfillment === "delivery" ? "On Its Way!" : "Ready for Pickup!") :
               preparing ? "Your order is getting prepared." :
               "Order Confirmed"}
            </h2>
            <p className="text-muted-foreground text-sm">
              {order.fulfillment === "pickup" ? `Pickup at ${order.pickupArea}` : "Delivery"} • {order.scheduledTime}
            </p>

            <div className="mt-8 flex justify-between items-center relative px-2">
              <div className="absolute top-1/2 left-4 right-4 h-1 bg-muted -translate-y-1/2 z-0">
                <div 
                  className="h-full bg-primary transition-all duration-500" 
                  style={{ width: `${(Math.max(0, currentStepIdx) / 3) * 100}%` }}
                />
              </div>
              {steps.map((step, idx) => {
                const active = idx <= currentStepIdx;
                return (
                  <div key={step} className="relative z-10 flex flex-col items-center gap-2 bg-card">
                    <div className={`w-4 h-4 rounded-full border-2 ${active ? "bg-primary border-primary" : "bg-card border-muted-foreground"}`} />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-[10px] uppercase font-bold tracking-wider text-muted-foreground mt-2 px-1">
              <span>Confirmed</span>
              <span>Preparing</span>
              <span>Ready</span>
              <span>Complete</span>
            </div>
          </div>
        )}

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

        <p className="text-center text-xs text-muted-foreground">
          Questions about this order? Contact customer care at{" "}
          <a
            href={`${SUPPORT_MAILTO}?subject=${encodeURIComponent(`Order #${order.id} - Cook Next Door`)}`}
            className="text-primary font-semibold"
            data-testid="link-customer-care-order"
          >
            {SUPPORT_EMAIL}
          </a>
        </p>
      </div>
    </CustomerLayout>
  );
}
