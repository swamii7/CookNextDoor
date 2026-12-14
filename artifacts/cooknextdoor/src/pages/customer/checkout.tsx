import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListKitchenSlots, getListKitchenSlotsQueryKey, usePlaceTestOrder, getListTestOrdersQueryKey, getGetTestAnalyticsQueryKey,
} from "@workspace/api-client-react";
import { CustomerLayout, TopBar } from "@/components/layout";
import { PrimaryButton } from "@/components/ui-kit";
import { useCart } from "@/hooks/use-cart";
import { CartItemSource } from "@/components/cart-item-source";
import { OrderFeeSummary } from "@/components/order-fee-summary";
import { CartStockStatus } from "@/components/cart-stock-status";
import { PickupSlotPicker } from "@/components/pickup-slot-picker";
import { checkSlot, groupByIstDate } from "@/lib/pickup-slots";
import { CheckoutStep, StepNav } from "@/components/checkout-step";
import { CheckoutRecommendations } from "@/components/checkout-recommendations";
import { useCartAvailability } from "@/hooks/use-cart-availability";
import { getImageUrl } from "@/lib/image-helper";
import { formatMoney, priceOf, currencyOf } from "@/lib/money";
import { useCustomerLocation } from "@/lib/location";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TestModeBanner } from "@/components/market/test-mode";
import { KitchenAvailability, useKitchen } from "@/components/market/kitchen-availability";
import { useAddresses, useMarketProfile } from "@/components/market/account-sections";
import { AUTH, errorStatus, errorText, formatIST, inr, newRequestKey, scopedKey, useMarketUser } from "@/lib/market";
import { AlertTriangle, CalendarClock, Loader2, MapPin, ShoppingBag, Store, Truck, Wallet } from "lucide-react";

export default function CheckoutPage() {
  const { items, subtotal, chefId, replaceCart, clearCart } = useCart();
  const stock = useCartAvailability(items);
  const here = useCustomerLocation();
  const { isLoaded, ready, userId } = useMarketUser();
  const profile = useMarketProfile();
  const addresses = useAddresses();
  const kitchen = useKitchen(chefId ?? 0);
  const cid = chefId ?? 0;
  const slots = useListKitchenSlots(cid, { query: { queryKey: getListKitchenSlotsQueryKey(cid), enabled: cid > 0, refetchInterval: 30_000, refetchOnWindowFocus: true } });
  const place = usePlaceTestOrder({ request: AUTH });
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const currency = items.length ? currencyOf(items[0]) : "INR";

  const [slot, setSlot] = useState("");
  const [pickDate, setPickDate] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, []);
  const lines = useMemo(() => items.map((i) => ({ dishId: i.dishId, quantity: i.quantity, name: i.name })), [items]);
  const slotList = useMemo(() => (slots.isError ? [] : slots.data ?? []), [slots.data, slots.isError]);
  const days = useMemo(() => groupByIstDate(slotList), [slotList]);
  const anyOpen = slotList.some((s) => checkSlot(s, lines, now).ok);
  // Keep date valid; clear time if it no longer passes the shared check.
  useEffect(() => {
    if (!days.some((d) => d.date === pickDate)) {
      const first = days.find((d) => d.slots.some((x) => checkSlot(x, lines, Date.now()).ok)) ?? days[0];
      setPickDate(first?.date ?? "");
    }
  }, [days, pickDate, lines]);
  useEffect(() => {
    if (!slot) return;
    const day = days.find((d) => d.date === pickDate);
    const s = day?.slots.find((x) => x.at === slot);
    if (!s || !checkSlot(s, lines, now).ok) setSlot("");
  }, [slot, days, pickDate, lines, now, cid]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [instructions, setInstructions] = useState("");
  const [placeId, setPlaceId] = useState<string>("current");
  const [isTest, setIsTest] = useState(false);
  const [paymentPreference, setPaymentPreference] = useState<"cash" | "upi">("cash");
  const [err, setErr] = useState("");
  const initFor = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (initFor.current !== userId) { setName(""); setPhone(""); }
    if (profile.data && initFor.current !== userId) { initFor.current = userId; setName(profile.data.name); setPhone(profile.data.phone); }
  }, [profile.data, userId]);

  // Idempotency: one key per exact payload. Retrying the identical payload reuses it;
  // any change (user, items, slot, contact, instructions, location) gets a fresh key.
  const keyRef = useRef<{ sig: string; key: string }>({ sig: "", key: "" });
  const requestKeyFor = (payload: unknown) => {
    const sig = JSON.stringify([userId, payload]);
    if (keyRef.current.sig !== sig) keyRef.current = { sig, key: newRequestKey() };
    return keyRef.current.key;
  };

  const changed = useMemo(() => items.flatMap((i) => {
    const live = stock.dishes.find((d) => d.id === i.dishId);
    return live && live.price !== i.unitPrice ? [{ item: i, price: live.price }] : [];
  }), [items, stock.dishes]);

  const savedList = addresses.data ?? [];
  const loc = placeId === "current" ? here : savedList.find((a) => String(a.id) === placeId) ?? null;
  const locLabel = loc ? ("address" in loc ? `${loc.label}: ${loc.address}` : loc.label) : null;

  const acceptPrices = () => replaceCart(items.map((i) => {
    const c = changed.find((x) => x.item.dishId === i.dishId);
    return c ? { ...i, unitPrice: c.price } : i;
  }));

  const blocked = !items.length ? "Your cart is empty."
    : currency !== "INR" ? "Test orders support INR-priced dishes only. Remove historical items to continue."
    : kitchen.isLoading ? "Checking the kitchen's schedule…"
    : kitchen.isError || !kitchen.data ? "We couldn't confirm the kitchen's schedule. Retry before placing a test order."
    : kitchen.data.settings.paused ? (kitchen.data.reason || "This kitchen has paused ordering.")
    : slots.isLoading ? "Loading pickup windows…"
    : slots.isError ? "We couldn't load pickup windows. Retry before placing a test order."
    : slotList.length === 0 ? (kitchen.data.reason || "This kitchen has no pickup windows in the next 7 days.")
    : !anyOpen ? `No pickup window can take this cart in the next 7 days. ${checkSlot(slotList[slotList.length - 1], lines, now).reason ?? ""}`.trim()
    : changed.length ? "Prices changed. Review and accept the new prices first."
    : !stock.allAvailable ? (stock.checking ? "Checking current availability…" : "Some portions are unavailable. Update your cart.")
    : null;

  const [openStep, setOpenStep] = useState(0);
  const [errStep, setErrStep] = useState<number | null>(null);
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0]));
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const testRef = useRef<HTMLInputElement>(null);
  const stepIds = ["step-method", "step-time", "step-contact", "step-extras", "step-payment"];
  const contactOk = !!loc && !!name.trim() && phone.replace(/\D/g, "").length >= 10;
  const contactError = (): { msg: string; focus?: React.RefObject<HTMLInputElement | null> } | null =>
    !loc ? { msg: "Choose a saved place or set your location so we can check you are within 15 km." }
    : !name.trim() ? { msg: "Add your name.", focus: nameRef }
    : phone.replace(/\D/g, "").length < 10 ? { msg: "Add a 10-digit mobile number the cook can reach.", focus: phoneRef }
    : null;
  const reveal = (i: number, focus?: React.RefObject<HTMLInputElement | null>) => {
    setOpenStep(i);
    setVisited((v) => new Set(v).add(i));
    requestAnimationFrame(() => {
      const el = document.getElementById(stepIds[i]);
      el?.scrollIntoView({ behavior: "smooth", block: "start" });
      (focus?.current ?? document.getElementById(`${stepIds[i]}-head`) as HTMLElement | null)?.focus({ preventScroll: true });
    });
  };
  const go = (i: number) => { setErr(""); setErrStep(null); reveal(i); };
  const fail = (i: number, msg: string, focus?: React.RefObject<HTMLInputElement | null>) => { setErr(msg); setErrStep(i); reveal(i, focus); };
  const toggle = (i: number) => { if (openStep === i) setOpenStep(-1); else { setOpenStep(i); setVisited((v) => new Set(v).add(i)); } };

  const submit = () => {
    setErr(""); setErrStep(null);
    if (blocked) return setErr(blocked);
    if (!slot) return fail(1, "Choose a pickup window.");
    const ce = contactError();
    if (ce || !loc) return fail(2, ce?.msg ?? "Choose a location.", ce?.focus);
    if (!isTest) return fail(4, "Tick the test-order confirmation to continue.", testRef);
    const chk = checkSlot(slotList.find((s) => s.at === slot), lines, Date.now());
    if (!chk.ok) { setSlot(""); return fail(1, `That pickup window is no longer available: ${chk.reason} Choose another.`); }
    const payload = {
      chefId: cid, scheduledAt: slot, paymentPreference,
      items: items.map((i) => ({ dishId: i.dishId, quantity: i.quantity, expectedPrice: i.unitPrice })),
      name: name.trim(), phone: phone.trim(), instructions: instructions.trim(), lat: loc.lat, lng: loc.lng,
    };
    place.mutate({ data: { ...payload, requestKey: requestKeyFor(payload) } }, {
      onSuccess: (order) => {
        void qc.invalidateQueries({ queryKey: getGetTestAnalyticsQueryKey() });
        void qc.invalidateQueries({ queryKey: getListKitchenSlotsQueryKey(cid) });
        void qc.invalidateQueries({ queryKey: scopedKey(getListTestOrdersQueryKey({ role: "customer" }), userId) });
        keyRef.current = { sig: "", key: "" };
        clearCart();
        navigate(`/test-orders/${order.id}`);
      },
      onError: (e) => {
        if (errorStatus(e) === 409) { void stock.checkNow(); void slots.refetch(); }
        setErr(errorText(e, "We couldn't place the test order. Your details are kept; try again."));
      },
    });
  };

  if (!items.length) {
    return (
      <CustomerLayout active="cart" width="medium">
        <TopBar title="Checkout" backTo="/cart" right={false} />
        <div className="p-5 text-center py-20" data-testid="empty-checkout">
          <ShoppingBag className="w-10 h-10 mx-auto text-cnd-olive mb-3" />
          <h1 className="font-serif text-2xl font-bold mb-2">Nothing to check out</h1>
          <p className="text-muted-foreground mb-5">No fee is charged on an empty cart.</p>
          <Link href="/" className="inline-block px-5 py-3 rounded-xl bg-primary text-primary-foreground font-bold">Find a kitchen</Link>
        </div>
      </CustomerLayout>
    );
  }

  return (
    <CustomerLayout active="cart" width="medium">
      <TopBar title="Test checkout" backTo="/cart" right={false} />
      <div className="p-5 pb-28 md:pt-4 space-y-5">
        <TestModeBanner title="Test checkout · not a real order" />
        <div className="lg:grid lg:grid-cols-[1fr_360px] lg:gap-6 lg:items-start space-y-5 lg:space-y-0">
          <div className="space-y-5">
            {isLoaded && !ready && (
              <div className="rounded-2xl border border-border bg-cnd-pistachio/40 p-5 text-sm">
                <p className="font-semibold mb-2">Sign in to place a test order.</p>
                <Link href="/sign-in" className="inline-block px-4 py-2 rounded-xl bg-primary text-primary-foreground font-bold" data-testid="link-checkout-sign-in">Sign in</Link>
              </div>
            )}

            <CheckoutStep id="step-method" index={1} title="How You Want to Get Your Food" icon={<Store className="w-5 h-5 text-cnd-olive" />} open={openStep === 0} done onToggle={() => toggle(0)} summary="Pickup from the kitchen">
              <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Fulfilment">
                <div role="radio" aria-checked="true" className="rounded-xl border-2 border-primary bg-primary/5 p-3">
                  <p className="font-bold text-sm">Pickup from the kitchen</p>
                  <p className="text-xs text-muted-foreground">Exact address shown once the cook accepts.</p>
                </div>
                <div role="radio" aria-checked="false" aria-disabled="true" className="rounded-xl border border-dashed border-border p-3 opacity-60" data-testid="option-delivery-unavailable">
                  <p className="font-bold text-sm flex items-center gap-1.5"><Truck className="w-4 h-4" /> Delivery</p>
                  <p className="text-xs text-muted-foreground">Unavailable. No courier is connected.</p>
                </div>
              </div>
              <div className="mt-4"><KitchenAvailability chefId={cid} /></div>
              {kitchen.data && !kitchen.data.available && !kitchen.data.settings.paused && anyOpen && (
                <p className="text-xs text-cnd-olive font-semibold mt-2" data-testid="text-future-slots">Closed right now, but you can schedule a later pickup window in the next step.</p>
              )}
              <StepNav id="method" onNext={() => go(1)} />
            </CheckoutStep>

            <CheckoutStep id="step-time" index={2} title="Pickup window" icon={<CalendarClock className="w-5 h-5 text-cnd-olive" />} open={openStep === 1} done={!!slot} error={errStep === 1} onToggle={() => toggle(1)}
              summary={slot ? `${formatIST(slot, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} IST` : "No pickup time selected yet"}>
              <p className="text-sm text-muted-foreground mb-3">Next 7 days, India time. Times are the cook's estimate.</p>
              {slots.isLoading ? <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-14 rounded-xl bg-muted animate-pulse" />)}</div>
                : slots.isError ? <p className="text-sm text-destructive">Couldn't load pickup windows. <button className="underline" onClick={() => void slots.refetch()}>Retry</button></p>
                : (slots.data ?? []).length === 0 ? <p className="text-sm rounded-xl border border-dashed border-border p-4 text-muted-foreground" data-testid="empty-slots">No pickup windows open this week. The kitchen may be paused, closed for a holiday or fully booked.</p>
                : <PickupSlotPicker slots={slotList} lines={lines} now={now} date={pickDate} onDate={(d) => { setPickDate(d); setSlot(""); }} value={slot} onChange={setSlot} />}
              {errStep === 1 && err && <p role="alert" className="text-sm text-destructive mt-3" data-testid="text-step-error-time">{err}</p>}
              <StepNav id="time" onBack={() => go(0)} onNext={() => slot ? go(2) : fail(1, "Choose a pickup window.")} />
            </CheckoutStep>

            <CheckoutStep id="step-contact" index={3} title="Your location and contact" icon={<MapPin className="w-5 h-5 text-cnd-olive" />} open={openStep === 2} done={contactOk} error={errStep === 2} onToggle={() => toggle(2)}
              summary={contactOk ? `${name.trim()} · ${phone.trim()}${locLabel ? ` · ${locLabel}` : ""}` : "Location, name and mobile needed"}>
              <label className="block text-sm font-semibold">Ordering from
                <select value={placeId} onChange={(e) => setPlaceId(e.target.value)} className="mt-1 w-full h-9 rounded-md border border-input bg-background px-3 text-sm" data-testid="select-checkout-place">
                  <option value="current">{here ? `Current: ${here.label}` : "Current location (not set)"}</option>
                  {savedList.map((a) => <option key={a.id} value={a.id}>{a.label}: {a.address}</option>)}
                </select>
              </label>
              {!loc && <p className="text-xs text-destructive mt-1">Set a location from Discover or add a saved place in <Link href="/account" className="underline">Account</Link>.</p>}
              {loc && <p className="text-xs text-muted-foreground mt-1">Kitchens must be within 15 km of {locLabel}.</p>}
              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                <label className="text-sm font-semibold">Name<Input ref={nameRef} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="mt-1 bg-background" data-testid="input-checkout-name" /></label>
                <label className="text-sm font-semibold">Mobile<Input ref={phoneRef} value={phone} maxLength={30} inputMode="tel" onChange={(e) => setPhone(e.target.value)} className="mt-1 bg-background" data-testid="input-checkout-phone" /></label>
              </div>
              <label className="block text-sm font-semibold mt-3">Preparation instructions (optional)
                <Textarea value={instructions} maxLength={500} rows={3} placeholder="Less oil, no coriander, extra chutney..." onChange={(e) => setInstructions(e.target.value)} className="mt-1 bg-background" data-testid="input-checkout-instructions" />
              </label>
              {errStep === 2 && err && <p role="alert" className="text-sm text-destructive mt-3" data-testid="text-step-error-contact">{err}</p>}
              <StepNav id="contact" onBack={() => go(1)} onNext={() => { const m = contactError(); if (m) fail(2, m.msg, m.focus); else go(3); }} />
            </CheckoutStep>

            <CheckoutStep id="step-extras" index={4} title="Add something? (optional)" icon={<ShoppingBag className="w-5 h-5 text-cnd-olive" />} open={openStep === 3} done={visited.has(3)} onToggle={() => toggle(3)} summary="Optional suggestions from this kitchen">
              <CheckoutRecommendations dishes={stock.dishes} loading={stock.checking} failed={stock.failed} onRefresh={stock.checkNow} />
              <StepNav id="extras" onBack={() => go(2)} onNext={() => go(4)} />
            </CheckoutStep>

            <CheckoutStep id="step-payment" index={5} title="Payment" icon={<Wallet className="w-5 h-5 text-cnd-olive" />} open={openStep === 4} done={isTest} error={errStep === 4} onToggle={() => toggle(4)} summary={isTest ? "Test order confirmed, nothing charged" : "Test-only, confirm below"}>
              <fieldset className="grid sm:grid-cols-2 gap-3 mb-3">
                <legend className="text-sm font-semibold mb-2">Payment preference (test only)</legend>
                {([["cash", "Cash at Pickup"], ["upi", "UPI"]] as const).map(([value, label]) => (
                  <label key={value} className={`flex items-center gap-2 rounded-xl border p-4 cursor-pointer ${paymentPreference === value ? "border-primary bg-primary/5" : "border-border"}`}>
                    <input type="radio" name="payment-preference" value={value} checked={paymentPreference === value} onChange={() => setPaymentPreference(value)} className="accent-primary" data-testid={`payment-option-${value}`} />
                    <span className="font-semibold text-sm">{label}</span>
                  </label>
                ))}
              </fieldset>
              <div className="rounded-xl border border-border bg-primary/5 p-3" data-testid="payment-test-only">
                <p className="text-sm font-bold">Test checkout, no payment collected</p>
                <p className="text-xs text-muted-foreground mt-1">Only test orders are currently available. You won't be charged online or at pickup.</p>
              </div>
              <label className="mt-4 flex items-start gap-2.5 rounded-xl border-2 border-dashed border-primary/50 p-3 text-sm cursor-pointer">
                <input ref={testRef} type="checkbox" checked={isTest} onChange={(e) => setIsTest(e.target.checked)} className="mt-1 accent-[hsl(var(--primary))]" data-testid="checkbox-test-order" />
                <span>I understand this is a <strong>test order</strong>. Nothing is charged, delivered or paid to the cook.</span>
              </label>
              {errStep === 4 && err && <p role="alert" className="text-sm text-destructive mt-3" data-testid="text-step-error-payment">{err}</p>}
              <StepNav id="payment" onBack={() => go(3)} />
            </CheckoutStep>
          </div>

          <aside className="bg-card rounded-2xl border border-border p-5 lg:sticky lg:top-28">
            <h2 className="font-serif text-lg font-bold mb-1">Your tiffin</h2>
            {items[0]?.chefKitchenName || items[0]?.chefName ? <p className="text-xs text-muted-foreground mb-3">From {items[0].chefKitchenName || items[0].chefName}</p> : null}
            <ul className="space-y-3 mb-4">
              {items.map((item) => (
                <li key={item.dishId} className="flex items-center gap-3">
                  <img src={getImageUrl(item.image)} alt="" className="w-11 h-11 rounded-lg object-cover" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate">{item.name}</div>
                    <CartItemSource item={item} />
                    <CartStockStatus status={stock.statusFor(item)} />
                    <div className="text-xs text-muted-foreground">Qty {item.quantity}</div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">{priceOf(item, item.unitPrice * item.quantity)}</span>
                </li>
              ))}
            </ul>
            {changed.length > 0 && (
              <div role="alert" className="rounded-xl bg-cnd-gold/20 p-3 text-sm mb-3" data-testid="alert-price-changed">
                <p className="font-bold flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> Prices changed</p>
                <ul className="text-xs mt-1">{changed.map((c) => <li key={c.item.dishId}>{c.item.name}: {inr(c.item.unitPrice)} → {inr(c.price)}</li>)}</ul>
                <button onClick={acceptPrices} className="mt-2 underline font-semibold text-xs" data-testid="button-accept-prices">Accept new prices</button>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-3 text-sm">
              <span className="text-muted-foreground">Food subtotal</span>
              <span className="font-bold tabular-nums">{formatMoney(subtotal, currency)}</span>
            </div>
            <OrderFeeSummary subtotal={subtotal} currency={currency} itemCount={items.length} />
            <p className="text-xs text-muted-foreground mt-2">The server recalculates the total. Payment is not collected for test orders.</p>

            {((err && errStep === null) || (blocked && !stock.checking && items.length > 0)) && (
              <p role="alert" className="text-sm text-destructive mt-3" data-testid="text-checkout-error">
                {(errStep === null && err) || blocked}
                {!stock.allAvailable && !stock.checking && <Link href="/cart" className="block underline mt-1">Update cart</Link>}
                {(kitchen.isError || slots.isError) && <button type="button" onClick={() => { void kitchen.refetch(); void slots.refetch(); }} className="block underline mt-1" data-testid="button-retry-kitchen">Retry schedule check</button>}
              </p>
            )}
            <PrimaryButton onClick={submit} disabled={place.isPending || !ready} className="py-4 mt-4 inline-flex items-center justify-center gap-2" data-testid="button-place-test-order">
              {place.isPending && <Loader2 className="w-4 h-4 animate-spin" />} Place test order
            </PrimaryButton>
            <Link href="/" className="block text-center text-sm font-bold text-primary py-2">Keep browsing</Link>
          </aside>
        </div>
      </div>
    </CustomerLayout>
  );
}
