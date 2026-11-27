import { useEffect, useRef, useState } from "react";
import { useSearch } from "wouter";
import {
  useGetChefProfile,
  getGetChefProfileQueryKey,
  useUpdateChefProfile,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { MapPin, ShieldCheck, CheckCircle2, Loader2, Navigation } from "lucide-react";
import { ChefGate } from "@/chef/components/chef-gate";
import { PageHeader } from "@/chef/components/layout";
import { PageSkeleton, ErrorState } from "@/chef/components/states";
import { AddressSearch } from "@/chef/components/address-search";
import { KitchenMap } from "@/chef/components/mini-map";
import { useToast } from "@/hooks/use-toast";

export default function MapPage() {
  return <ChefGate active="map">{(id) => <Inner chefId={id} />}</ChefGate>;
}

function Inner({ chefId }: { chefId: number }) {
  const addressRequested = new URLSearchParams(useSearch()).get("section") === "address";
  const addressSection = useRef<HTMLElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: profile, isLoading, isError, refetch } = useGetChefProfile(chefId, {
    query: { queryKey: getGetChefProfileQueryKey(chefId) },
    request: { credentials: "include" },
  });
  const update = useUpdateChefProfile({ request: { credentials: "include" } });

  const [address, setAddress] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const initFor = useRef<number | null>(null);

  useEffect(() => {
    if (profile && initFor.current !== chefId) {
      initFor.current = chefId;
      setAddress(profile.address ?? "");
      setLat(profile.lat ?? null);
      setLng(profile.lng ?? null);
    }
  }, [profile, chefId]);

  useEffect(() => {
    if (!addressRequested || !profile || isLoading || isError) return;
    addressSection.current?.scrollIntoView({ block: "start" });
    addressSection.current?.querySelector("input")?.focus({ preventScroll: true });
  }, [addressRequested, !!profile, isLoading, isError]);

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError || !profile) return <ErrorState onRetry={() => refetch()} />;

  const dirty = address.trim() !== (profile.address ?? "") || lat !== profile.lat || lng !== profile.lng;
  const canSave = dirty && lat != null && lng != null && address.trim().length >= 3;

  const save = () => {
    if (lat == null || lng == null) return;
    update.mutate(
      {
        id: chefId,
        data: {
          address: address.trim(),
          lat,
          lng,
          pickupArea: profile.pickupArea || undefined,
          pickupInstructions: profile.pickupInstructions || undefined,
          phone: profile.phone || undefined,
        },
      },
      {
        onSuccess: (saved) => {
          queryClient.setQueryData(getGetChefProfileQueryKey(chefId), saved);
          toast({ title: "Kitchen location saved" });
        },
        onError: () => toast({ title: "Couldn't save location", description: "Please try again.", variant: "destructive" }),
      },
    );
  };

  const hasPin = lat != null && lng != null;
  const approx = profile.approxLat != null && profile.approxLng != null && !dirty ? { lat: profile.approxLat, lng: profile.approxLng } : null;

  return (
    <>
      <PageHeader eyebrow="Kitchen" title="Kitchen map" sub="Where neighbours will collect their food. Search an address to move your pin." />

      <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
        <section className="bg-card border border-border rounded-2xl p-3">
          {hasPin ? (
            <KitchenMap lat={lat!} lng={lng!} label={address} approx={approx} height={460} />
          ) : (
            <div className="h-[460px] rounded-2xl bg-secondary/50 border border-dashed border-border grid place-items-center text-center px-8" data-testid="state-no-pin">
              <div>
                <MapPin className="w-8 h-8 text-cnd-olive mx-auto" />
                <p className="font-serif text-xl font-semibold text-cnd-olive mt-3">No pin yet</p>
                <p className="text-sm text-muted-foreground mt-1">Search for your kitchen address to place it on the map.</p>
              </div>
            </div>
          )}
          {approx && (
            <p className="text-xs text-muted-foreground px-2 pt-3 flex items-center gap-2">
              <span className="inline-block w-3 h-3 rounded-full border border-dashed border-cnd-olive bg-secondary" />
              Shaded area: the approximate zone customers see before you accept their order.
            </p>
          )}
        </section>

        <div className="space-y-5">
          <section ref={addressSection} id="pickup-address" className="bg-card border border-border rounded-2xl p-6 scroll-mt-32">
            <h2 className="text-sm font-bold mb-2">Pickup Address</h2>
            <AddressSearch
              value={address}
              onChange={(v) => {
                setAddress(v);
                setLat(null);
                setLng(null);
              }}
              onPick={(r) => {
                setAddress(r.label);
                setLat(r.lat);
                setLng(r.lng);
              }}
            />
            {hasPin && (
              <p className="text-xs text-cnd-olive font-semibold mt-3 flex items-center gap-1.5" data-testid="text-coords">
                <CheckCircle2 className="w-3.5 h-3.5" /> Pinned at {lat!.toFixed(5)}, {lng!.toFixed(5)}
              </p>
            )}
            <button
              onClick={save}
              disabled={!canSave || update.isPending}
              className="mt-5 w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center justify-center gap-2 hover:bg-cnd-red-deep disabled:opacity-40"
              data-testid="button-save-location"
            >
              {update.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
              {dirty ? "Save new location" : "Location saved"}
            </button>
          </section>

          {hasPin && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 bg-card border border-border rounded-2xl p-4 hover:bg-secondary/40"
              data-testid="link-directions"
            >
              <Navigation className="w-5 h-5 text-primary" />
              <span className="text-sm font-semibold">Open your pin in Google Maps</span>
            </a>
          )}

          <div className="bg-cnd-gold/15 rounded-2xl p-5 flex gap-3">
            <ShieldCheck className="w-5 h-5 text-cnd-ink shrink-0 mt-0.5" />
            <p className="text-sm text-cnd-ink/85 leading-relaxed">
              Your exact address stays private. Customers see only your neighbourhood until you accept their order.
              Pickup instructions and phone live in <b>Settings</b>.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
